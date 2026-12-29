/** What `GraphView` hands deck.gl: its nodes, links and labels as layers, for the screen and for an exported picture. */
import type { RefObject } from 'react'
import { IconLayer, LineLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers'
import type { ChromeTheme } from '../styles/chromeTheme.js'
import { hexToRgb, hexToRgba, type RGBA } from '../internal/color.js'
import type { GraphViewIcons, GraphViewLink, GraphViewNode } from './GraphView.js'
import { LABEL_MAX_NODES, LABEL_SIZE, NODE_SIZE, dashSegments, drawColor, linkPositions, roomForLabels, toScreen, type Point } from './GraphView.helpers.js'

/** The links' layer, whose picks are links. */
export const LINKS_LAYER = 'links'
/** Glyphs are rasterised at twice the label size, so they map one to one on a high-density display. */
const LABEL_FONT = { fontSize: LABEL_SIZE * 2, buffer: 2 }
const ARROW_PX = 32
const ARROW_SIZE = 9
const LINE_WIDTH = 1.5

export interface Scene {
  nodes: readonly GraphViewNode[]
  links: readonly GraphViewLink[]
  pairs: Array<[number, number]>
  icons?: GraphViewIcons
  selected: ReadonlySet<string>
  /** The selection's colour as hex. */
  selectionColor: string
  palette: ChromeTheme
  /** The label font: the host element's `--font-sans`, resolved for the canvas. */
  font: RefObject<string>
}

export function toneColor(palette: ChromeTheme, tone: GraphViewNode['tone']): string {
  if (tone === 'accent') return palette.colorAccent
  if (tone === 'muted') return palette.textMuted
  if (tone === 'warning') return palette.statusWarning
  if (tone === 'danger') return palette.colorDestructive
  return palette.statusInfo
}

const sizeOf = (node: GraphViewNode) => node.size ?? NODE_SIZE

/** The nodes whose label is drawn at `zoom`: where there is room, and always when selected. */
function labelledAt({ nodes, selected }: Scene, positions: Float32Array, zoom: number): number[] {
  const named = nodes.flatMap((n, i) => (n.label && (nodes.length <= LABEL_MAX_NODES || selected.has(n.id)) ? [i] : []))
  if (nodes.length > LABEL_MAX_NODES) return named
  const camera = { target: [0, 0, 0] as [number, number, number], zoom }
  const shown = roomForLabels(nodes.map((n, i) => ({
    at: toScreen([positions[i * 2], positions[i * 2 + 1]], camera, 0, 0),
    size: sizeOf(n),
    text: n.label ?? '',
    sublabel: n.sublabel,
    always: selected.has(n.id),
  })))
  return named.filter(i => shown.has(i))
}

function nodeMarks(scene: Scene, getPosition: (index: number) => [number, number], updateTriggers: object) {
  const { nodes, palette, selected } = scene
  const indices = nodes.map((_, i) => i)
  const getColor = (i: number) => drawColor(nodes[i].color, toneColor(palette, nodes[i].tone), nodes[i].dimmed)
  const ring = new ScatterplotLayer<number>({
    id: 'selection',
    data: indices.filter(i => selected.has(nodes[i].id)),
    getPosition,
    getRadius: i => sizeOf(nodes[i]) / 2 + 5,
    radiusUnits: 'pixels',
    stroked: true,
    filled: false,
    getLineColor: hexToRgb(scene.selectionColor),
    lineWidthUnits: 'pixels',
    getLineWidth: 2,
    updateTriggers,
  })
  const circles = new ScatterplotLayer<number>({
    id: 'circles',
    data: indices.filter(i => !(scene.icons && nodes[i].icon)),
    getPosition,
    getRadius: i => sizeOf(nodes[i]) / 2,
    radiusUnits: 'pixels',
    getFillColor: getColor,
    pickable: true,
    updateTriggers,
  })
  const symbols = scene.icons
    ? new IconLayer<number>({
        id: 'icons',
        data: indices.filter(i => nodes[i].icon),
        iconAtlas: scene.icons.atlas as string,
        iconMapping: scene.icons.mapping,
        getIcon: i => nodes[i].icon ?? '',
        getPosition,
        getSize: i => sizeOf(nodes[i]),
        sizeUnits: 'pixels',
        getColor,
        pickable: true,
        updateTriggers,
      })
    : null
  return [ring, circles, symbols]
}

function nodeLabels(scene: Scene, labelled: number[], getPosition: (index: number) => [number, number], updateTriggers: object) {
  const { nodes, palette } = scene
  // The label's own ground keeps a link behind it from striking through the text.
  const ground = { background: true, getBackgroundColor: hexToRgba(palette.colorBgPrimary, 190), backgroundPadding: [2, 0] as [number, number] }
  const common = { ...ground, getPosition, fontFamily: scene.font.current, fontSettings: LABEL_FONT, updateTriggers }
  const labels = new TextLayer<number>({
    ...common,
    id: 'labels',
    data: labelled,
    getText: i => nodes[i].label ?? '',
    getPixelOffset: i => [0, sizeOf(nodes[i]) / 2 + 12],
    getSize: LABEL_SIZE,
    getColor: i => drawColor(undefined, palette.colorTextPrimary, nodes[i].dimmed),
  })
  const sublabels = new TextLayer<number>({
    ...common,
    id: 'sublabels',
    data: labelled.filter(i => nodes[i].sublabel),
    getText: i => nodes[i].sublabel ?? '',
    getPixelOffset: i => [0, sizeOf(nodes[i]) / 2 + 12 + LABEL_SIZE + 2],
    getSize: LABEL_SIZE - 1,
    getColor: i => drawColor(undefined, palette.colorTextSecondary, nodes[i].dimmed),
  })
  return [labels, sublabels]
}

/** The links whose two ends are drawn, in the order of `scene.pairs`. */
export function drawnLinks(scene: Scene): GraphViewLink[] {
  const ids = new Set(scene.nodes.map(n => n.id))
  return scene.links.filter(l => ids.has(l.source) && ids.has(l.target))
}

/** A link's colour: the selection's when both its ends are selected. */
function linkColor(scene: Scene, link: GraphViewLink): RGBA {
  if (link.ended) return [0, 0, 0, 0]
  const joined = scene.selected.has(link.source) && scene.selected.has(link.target)
  return drawColor(joined ? scene.selectionColor : link.color, scene.palette.textMuted, link.dimmed)
}

let arrowSheet: HTMLCanvasElement | null = null
/** An arrowhead pointing right, drawn once and coloured per link. */
function arrowAtlas(): HTMLCanvasElement {
  if (arrowSheet) return arrowSheet
  const sheet = Object.assign(document.createElement('canvas'), { width: ARROW_PX, height: ARROW_PX })
  const pen = sheet.getContext('2d')
  if (pen) {
    pen.fillStyle = 'white'
    pen.beginPath()
    pen.moveTo(ARROW_PX, ARROW_PX / 2)
    pen.lineTo(0, 2)
    pen.lineTo(0, ARROW_PX - 2)
    pen.fill()
  }
  arrowSheet = sheet
  return sheet
}

/** An arrowhead where each directed link meets its target's edge. */
function arrowheads(scene: Scene, drawn: GraphViewLink[], ends: Float32Array, updateTriggers: object) {
  const directed = drawn.flatMap((l, i) => (l.directed && l.source !== l.target ? [i] : []))
  if (directed.length === 0) return null
  const along = (i: number): Point => {
    const [dx, dy] = [ends[i * 4 + 2] - ends[i * 4], ends[i * 4 + 3] - ends[i * 4 + 1]]
    const length = Math.hypot(dx, dy) || 1
    return [dx / length, dy / length]
  }
  return new IconLayer<number>({
    id: 'arrowheads',
    data: directed,
    iconAtlas: arrowAtlas() as unknown as string,
    iconMapping: { arrow: { x: 0, y: 0, width: ARROW_PX, height: ARROW_PX, anchorX: ARROW_PX, anchorY: ARROW_PX / 2, mask: true } },
    getIcon: () => 'arrow',
    getPosition: i => [ends[i * 4 + 2], ends[i * 4 + 3]],
    getPixelOffset: i => {
      const gap = sizeOf(scene.nodes[scene.pairs[i][1]]) / 2 + 2
      const [ux, uy] = along(i)
      return [-ux * gap, -uy * gap]
    },
    getAngle: i => {
      const [ux, uy] = along(i)
      return (Math.atan2(-uy, ux) * 180) / Math.PI
    },
    getSize: ARROW_SIZE,
    sizeUnits: 'pixels',
    getColor: i => linkColor(scene, { ...drawn[i], ended: false, dimmed: drawn[i].dimmed || drawn[i].ended }),
    updateTriggers,
  })
}

function linkNames(scene: Scene, drawn: GraphViewLink[], ends: Float32Array, updateTriggers: object) {
  const { palette } = scene
  return new TextLayer<number>({
    id: 'link-labels',
    data: scene.nodes.length <= LABEL_MAX_NODES ? drawn.flatMap((link, i) => (link.label ? [i] : [])) : [],
    getText: i => drawn[i].label ?? '',
    getPosition: i => [(ends[i * 4] + ends[i * 4 + 2]) / 2, (ends[i * 4 + 1] + ends[i * 4 + 3]) / 2],
    getSize: LABEL_SIZE - 1,
    getColor: i => drawColor(undefined, palette.colorTextSecondary, drawn[i].dimmed || drawn[i].ended),
    background: true,
    getBackgroundColor: hexToRgb(palette.colorBgPrimary),
    backgroundPadding: [3, 1],
    fontFamily: scene.font.current,
    fontSettings: LABEL_FONT,
    updateTriggers,
  })
}

function linkLayers(scene: Scene, positions: Float32Array, updateTriggers: object) {
  const ends = linkPositions(positions, scene.pairs)
  const drawn = drawnLinks(scene)
  const colors = new Uint8Array(drawn.length * 4)
  drawn.forEach((link, i) => colors.set(linkColor(scene, link), i * 4))
  const dashes = dashSegments(ends, drawn.flatMap((link, i) => (link.ended ? [i] : [])))
  const line = (id: string, segments: Float32Array) => ({
    id,
    widthUnits: 'pixels' as const,
    getWidth: LINE_WIDTH,
    data: {
      length: segments.length / 4,
      attributes: {
        getSourcePosition: { value: segments, size: 2, stride: 16, offset: 0 },
        getTargetPosition: { value: segments, size: 2, stride: 16, offset: 8 },
      },
    },
  })
  const solid = line(LINKS_LAYER, ends)
  return [
    new LineLayer({ ...solid, pickable: true, data: { ...solid.data, attributes: { ...solid.data.attributes, getColor: { value: colors, size: 4, normalized: true } } } }),
    new LineLayer({ ...line('ended-links', dashes), getColor: drawColor(undefined, scene.palette.textMuted, true) }),
    arrowheads(scene, drawn, ends, updateTriggers),
    linkNames(scene, drawn, ends, updateTriggers),
  ]
}

/** The scene with its nodes at `positions`, its labels thinned for `zoom`. */
export function graphLayers(scene: Scene, positions: Float32Array, zoom: number) {
  const now = performance.now()
  const updateTriggers = { getPosition: now, getPixelOffset: now, getAngle: now }
  const getPosition = (i: number): [number, number] => [positions[i * 2], positions[i * 2 + 1]]
  return [
    ...linkLayers(scene, positions, updateTriggers),
    ...nodeMarks(scene, getPosition, updateTriggers),
    ...nodeLabels(scene, labelledAt(scene, positions, zoom), getPosition, updateTriggers),
  ]
}
