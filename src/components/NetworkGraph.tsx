import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { Deck, OrthographicView, type PickingInfo } from '@deck.gl/core'
import { IconLayer, LineLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers'
import { type ChromeTheme, themeFor } from '../styles/chromeTheme.js'
import { useTheme } from '../theme/useTheme.js'
import { hexToRgb } from '../internal/color.js'
import {
  HIERARCHY_MAX_NODES,
  LABEL_MAX_NODES,
  drawColor,
  fitView,
  hierarchyLayout,
  linkPositions,
  networkLayout,
  nextSelection,
  resolveLinks,
  seedPositions,
  type LayoutRun,
  type Point,
} from './NetworkGraph.helpers.js'

/**
 * NetworkGraph — a network of nodes and links for analysis: who is connected to whom, drawn on
 * the GPU so tens of thousands of nodes stay interactive. Import it from the
 * `staresdk/network-graph` subpath: `@deck.gl/core`, `@deck.gl/layers`, `d3-force` and
 * `@dagrejs/dagre` are optional peer dependencies. For a small directed graph laid out in layers
 * with boxed labels (lineage, a pipeline), use `GraphView`.
 *
 * Nodes and links are data: a node's `color` and `icon` and a link's `color` are the caller's
 * data colours and symbols, the same in every theme. A node with an `icon` is drawn from the
 * caller's `icons` atlas (the sprite sheet a map uses for the same rows, so a symbol is the same
 * on the map and in the graph); a node without one is a filled circle. `dimmed` fades a node or
 * link without removing it, for rows outside a time range. The chrome (labels, default link
 * colour, the selection ring) follows the look and theme through `chromeTheme`.
 *
 * `layout`: `network` (default) is force-directed and settles over a few seconds in short slices,
 * so a large graph never freezes the page; `hierarchy` arranges nodes in layers along each
 * link's direction and is used up to `HIERARCHY_MAX_NODES` nodes, above which the graph is drawn
 * as a network. A node that stays in the graph keeps its place when others are added or removed.
 * The view fits the graph when the set of nodes changes, not when only their text or colour does.
 *
 * Every node is labelled up to `LABEL_MAX_NODES` nodes; above that only selected nodes are.
 *
 * Selection is controlled: `selectedIds` draws a ring, a click calls `onSelect` with the new
 * selection (the clicked node; with Shift, Ctrl or ⌘ held, the selection with that node toggled;
 * empty space clears it). The user pans by dragging and zooms with the wheel. It adds no controls
 * of its own.
 *
 * `placeholder` is shown in place of the graph while there are no nodes: the caller's
 * `EmptyState` for an empty graph, a loading state or an error.
 */
export interface NetworkGraphNode {
  id: string
  label?: string
  /** A key of `icons.mapping`. */
  icon?: string
  /** A data colour as hex (`#rrggbb`). */
  color?: string
  /** Diameter in pixels (default 22). */
  size?: number
  dimmed?: boolean
}

export interface NetworkGraphLink {
  id: string
  source: string
  target: string
  /** A data colour as hex (`#rrggbb`); the theme's border colour when absent. */
  color?: string
  dimmed?: boolean
}

/** A sprite sheet and where each icon sits in it (deck.gl's `iconAtlas` and `iconMapping`). */
export interface NetworkGraphIcons {
  atlas: HTMLCanvasElement | ImageBitmap | string
  mapping: Record<string, { x: number; y: number; width: number; height: number; mask?: boolean }>
}

export interface NetworkGraphProps {
  nodes: readonly NetworkGraphNode[]
  links: readonly NetworkGraphLink[]
  icons?: NetworkGraphIcons
  layout?: 'network' | 'hierarchy'
  selectedIds?: readonly string[]
  onSelect?: (ids: string[]) => void
  placeholder?: ReactNode
  'aria-label': string
  style?: CSSProperties
}

const NODE_SIZE = 22
const SLICE_MS = 10
const LABEL_SIZE = 12
/** Glyphs are rasterised at twice the label size, so they map one to one on a high-density display. */
const LABEL_FONT = { fontSize: LABEL_SIZE * 2, buffer: 2 }

interface Scene {
  nodes: readonly NetworkGraphNode[]
  links: readonly NetworkGraphLink[]
  pairs: Array<[number, number]>
  icons?: NetworkGraphIcons
  selected: ReadonlySet<string>
  palette: ChromeTheme
  /** The label font: the host element's `--font-sans`, resolved for the canvas. */
  font: RefObject<string>
}

function nodeLayers(scene: Scene, positions: Float32Array, version: number) {
  const { nodes, palette, selected } = scene
  const at = (_: unknown, { index }: { index: number }): [number, number] => [positions[index * 2], positions[index * 2 + 1]]
  const indices = nodes.map((_, i) => i)
  const moved = { getPosition: version }
  const ring = new ScatterplotLayer<number>({
    id: 'selection',
    data: indices.filter(i => selected.has(nodes[i].id)),
    getPosition: i => [positions[i * 2], positions[i * 2 + 1]],
    getRadius: i => (nodes[i].size ?? NODE_SIZE) / 2 + 5,
    radiusUnits: 'pixels',
    stroked: true,
    filled: false,
    getLineColor: hexToRgb(palette.appMap.selectionRing),
    lineWidthUnits: 'pixels',
    getLineWidth: 2,
    updateTriggers: moved,
  })
  const circles = new ScatterplotLayer<number>({
    id: 'circles',
    data: indices.filter(i => !(scene.icons && nodes[i].icon)),
    getPosition: i => [positions[i * 2], positions[i * 2 + 1]],
    getRadius: i => (nodes[i].size ?? NODE_SIZE) / 2,
    radiusUnits: 'pixels',
    getFillColor: i => drawColor(nodes[i].color, palette.statusInfo, nodes[i].dimmed),
    pickable: true,
    updateTriggers: moved,
  })
  const symbols = scene.icons
    ? new IconLayer<number>({
        id: 'icons',
        data: indices.filter(i => nodes[i].icon),
        iconAtlas: scene.icons.atlas as string,
        iconMapping: scene.icons.mapping,
        getIcon: i => nodes[i].icon ?? '',
        getPosition: i => [positions[i * 2], positions[i * 2 + 1]],
        getSize: i => nodes[i].size ?? NODE_SIZE,
        sizeUnits: 'pixels',
        getColor: i => drawColor(nodes[i].color, palette.statusInfo, nodes[i].dimmed),
        pickable: true,
        updateTriggers: moved,
      })
    : null
  const labelled = indices.filter(i => nodes[i].label && (nodes.length <= LABEL_MAX_NODES || selected.has(nodes[i].id)))
  const labels = new TextLayer<number>({
    id: 'labels',
    data: labelled,
    getText: i => nodes[i].label ?? '',
    getPosition: i => at(null, { index: i }),
    getPixelOffset: i => [0, (nodes[i].size ?? NODE_SIZE) / 2 + 10],
    getSize: LABEL_SIZE,
    getColor: i => drawColor(undefined, palette.colorTextPrimary, nodes[i].dimmed),
    fontFamily: scene.font.current,
    fontSettings: LABEL_FONT,
    updateTriggers: moved,
  })
  return [ring, circles, symbols, labels]
}

function linkLayer(scene: Scene, positions: Float32Array) {
  const ends = linkPositions(positions, scene.pairs)
  const index = new Map(scene.nodes.map((n, i) => [n.id, i]))
  const drawn = scene.links.filter(l => index.has(l.source) && index.has(l.target))
  const colors = new Uint8Array(drawn.length * 4)
  drawn.forEach((link, i) => colors.set(drawColor(link.color, scene.palette.textMuted, link.dimmed), i * 4))
  return new LineLayer({
    id: 'links',
    data: {
      length: drawn.length,
      attributes: {
        getSourcePosition: { value: ends, size: 2, stride: 16, offset: 0 },
        getTargetPosition: { value: ends, size: 2, stride: 16, offset: 8 },
        getColor: { value: colors, size: 4, normalized: true },
      },
    },
    widthUnits: 'pixels',
    getWidth: 1.5,
  })
}

/** The deck.gl canvas of one mount: created once, removed on unmount. */
function useDeck(host: RefObject<HTMLDivElement | null>, onPick: RefObject<(id: string | null, additive: boolean) => void>, nodes: RefObject<readonly NetworkGraphNode[]>) {
  const deck = useRef<Deck<OrthographicView> | null>(null)
  useEffect(() => {
    if (!host.current) return
    const created = new Deck<OrthographicView>({
      parent: host.current,
      views: new OrthographicView({}),
      initialViewState: { target: [0, 0, 0], zoom: 0 },
      controller: true,
      onClick: (info: PickingInfo<number>, event) => {
        const source = event.srcEvent
        const picked = info.object === undefined || info.object === null ? null : (nodes.current[info.object]?.id ?? null)
        onPick.current(picked, source.shiftKey || source.ctrlKey || source.metaKey)
      },
      getCursor: ({ isHovering, isDragging }) => (isDragging ? 'grabbing' : isHovering ? 'pointer' : 'grab'),
    })
    deck.current = created
    return () => {
      created.finalize()
      deck.current = null
    }
  }, [host, nodes, onPick])
  return deck
}

interface LayoutArgs {
  host: RefObject<HTMLDivElement | null>
  deck: RefObject<Deck<OrthographicView> | null>
  scene: Scene
  layout: 'network' | 'hierarchy'
}

/** Lays the graph out, draws each slice, and fits the view once the set of nodes has settled. */
function useGraphLayout({ host, deck, scene, layout }: LayoutArgs) {
  const known = useRef(new Map<string, Point>())
  const run = useRef<LayoutRun | null>(null)
  const sceneRef = useRef(scene)
  const nodeKey = useMemo(() => scene.nodes.map(n => n.id).join('\u0000'), [scene.nodes])
  const linkKey = useMemo(() => scene.pairs.map(p => p.join(':')).join(','), [scene.pairs])

  useEffect(() => {
    sceneRef.current = scene
    const current = run.current
    if (current) deck.current?.setProps({ layers: [linkLayer(scene, current.positions), ...nodeLayers(scene, current.positions, performance.now())] })
  }, [scene, deck])

  useEffect(() => {
    const { nodes, pairs } = sceneRef.current
    const layered = layout === 'hierarchy' && nodes.length <= HIERARCHY_MAX_NODES
    const started = layered ? hierarchyLayout(nodes.length, pairs) : networkLayout(seedPositions(nodes, pairs, known.current), pairs)
    run.current = started
    let frame = 0
    const draw = () => {
      const settled = started.step(SLICE_MS)
      const now = sceneRef.current
      deck.current?.setProps({ layers: [linkLayer(now, started.positions), ...nodeLayers(now, started.positions, performance.now())] })
      if (!settled) {
        frame = requestAnimationFrame(draw)
        return
      }
      known.current = new Map(nodes.map((n, i) => [n.id, [started.positions[i * 2], started.positions[i * 2 + 1]]]))
      const box = host.current?.getBoundingClientRect()
      if (box) deck.current?.setProps({ initialViewState: fitView(started.positions, box.width, box.height) })
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [nodeKey, linkKey, layout, deck, host])
}

/**
 * The label font for the canvas: the family the host element resolves `--font-sans` to, read
 * once per look and theme (a canvas cannot read a CSS custom property).
 */
function useLabelFont(host: RefObject<HTMLDivElement | null>, lookKey: string): RefObject<string> {
  const font = useRef('sans-serif')
  useEffect(() => {
    if (host.current) font.current = getComputedStyle(host.current).fontFamily || 'sans-serif'
  }, [host, lookKey])
  return font
}

export function NetworkGraph({ nodes, links, icons, layout = 'network', selectedIds, onSelect, placeholder, 'aria-label': ariaLabel, style }: NetworkGraphProps) {
  const host = useRef<HTMLDivElement | null>(null)
  const { theme, look } = useTheme()
  const palette = themeFor(theme, look)
  const pairs = useMemo(() => resolveLinks(nodes, links), [nodes, links])
  const selected = useMemo(() => new Set(selectedIds ?? []), [selectedIds])
  const font = useLabelFont(host, `${theme}/${look}`)
  const scene = useMemo<Scene>(() => ({ nodes, links, pairs, icons, selected, palette, font }), [nodes, links, pairs, icons, selected, palette, font])

  const nodesRef = useRef(nodes)
  const onPick = useRef<(id: string | null, additive: boolean) => void>(() => {})
  useEffect(() => {
    nodesRef.current = nodes
    onPick.current = (id, additive) => onSelect?.(nextSelection(selectedIds ?? [], id, additive))
  }, [nodes, onSelect, selectedIds])

  const deck = useDeck(host, onPick, nodesRef)
  useGraphLayout({ host, deck, scene, layout })

  return (
    <div role="application" aria-label={ariaLabel} className="ui-network-graph" style={{ position: 'relative', width: '100%', height: '100%', minHeight: 0, overflow: 'hidden', background: 'var(--color-bg-primary)', ...style }}>
      <div ref={host} style={{ position: 'absolute', inset: 0, fontFamily: 'var(--font-sans)' }} />
      {nodes.length === 0 && placeholder !== undefined && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{placeholder}</div>
      )}
    </div>
  )
}
