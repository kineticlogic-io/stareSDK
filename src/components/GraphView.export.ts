/** Draws a `GraphView` scene to a PNG on a deck.gl canvas of its own, so the shown graph never moves. */
import { Deck, OrthographicView, type DeckProps } from '@deck.gl/core'
import type { GraphViewIcons, GraphViewLegendItem } from './GraphView.js'
import { NODE_SIZE, boundsOf, fitView, toScreen, type Camera } from './GraphView.helpers.js'
import { graphLayers, type Scene } from './GraphView.layers.js'

/** Drawn at twice its size, so it stays sharp on a slide. */
const PIXEL_RATIO = 2
/** The widest and tallest picture before `PIXEL_RATIO`; a device that draws less gives a softer picture, never a cut one. */
const MAX_SIDE = 4000
const MIN_SIZE = { width: 800, height: 520 }
const MARGIN = 100
const LEGEND = { row: 22, pad: 12, icon: 16, font: 12, inset: 16 }

export interface Frame {
  camera: Camera
  width: number
  height: number
}

/** A frame holding every node at the graph's own scale, or smaller when that is too large for one picture. */
export function wholeFrame(positions: Float32Array): Frame {
  const { minX, minY, maxX, maxY } = positions.length > 0 ? boundsOf(positions) : { minX: 0, minY: 0, maxX: 0, maxY: 0 }
  const side = (span: number, least: number) => Math.round(Math.min(MAX_SIDE, Math.max(least, span + MARGIN * 2)))
  const [width, height] = [side(maxX - minX, MIN_SIZE.width), side(maxY - minY, MIN_SIZE.height)]
  return { camera: fitView(positions, width, height), width, height }
}

/** The ids of the nodes whose middle lies in the frame. */
export function shownIn({ nodes }: Scene, positions: Float32Array, { camera, width, height }: Frame): Set<string> {
  return new Set(nodes.flatMap(({ id }, i) => {
    const [x, y] = toScreen([positions[i * 2], positions[i * 2 + 1]], camera, width, height)
    return x >= 0 && x <= width && y >= 0 && y <= height ? [id] : []
  }))
}

export type GraphDevice = Parameters<NonNullable<DeckProps['onDeviceInitialized']>>[0]

/**
 * Stops luma.gl watching the canvas of a removed deck.gl instance: `Deck.finalize()` leaves the
 * canvas context's observers running, which keep the canvas in memory (visgl/deck.gl#10355).
 */
export function releaseCanvas(device: GraphDevice | undefined): void {
  device?.getDefaultCanvasContext().destroy()
}

/** Renders the scene once on a canvas outside the page's layout, and hands the drawn canvas to `onDrawn`. */
async function rendered(scene: Scene, positions: Float32Array, { camera, width, height }: Frame, onDrawn: (drawn: HTMLCanvasElement) => void): Promise<void> {
  const holder = document.createElement('div')
  Object.assign(holder.style, { position: 'fixed', left: '0', top: '0', width: `${width}px`, height: `${height}px`, visibility: 'hidden', pointerEvents: 'none' })
  // One pixel until deck.gl gives it the frame's size, so a drawing made before that is told apart.
  const canvas = holder.appendChild(Object.assign(document.createElement('canvas'), { width: 1, height: 1 }))
  Object.assign(canvas.style, { width: '100%', height: '100%' })
  document.body.appendChild(holder)
  let deck: Deck<OrthographicView> | undefined
  let device: GraphDevice | undefined
  try {
    await new Promise<void>((done, failed) => {
      const layers = graphLayers(scene, positions, camera.zoom, new Map())
      deck = new Deck<OrthographicView>({
        canvas,
        width,
        height,
        useDevicePixels: PIXEL_RATIO,
        views: new OrthographicView({}),
        initialViewState: camera,
        layers,
        onDeviceInitialized: made => { device = made },
        onError: error => failed(error),
        // The drawing is only sure to be on the canvas within the frame that drew it.
        onAfterRender: () => {
          if (canvas.width === 1 || !layers.every(l => !l || l.isLoaded)) return
          onDrawn(canvas)
          done()
        },
      })
    })
  } finally {
    deck?.finalize()
    releaseCanvas(device)
    holder.remove()
  }
}

type Sheet = Exclude<GraphViewIcons['atlas'], string> | HTMLImageElement

/** The caller's sheet as something a canvas can draw: one given by its address is loaded. */
async function loadedSheet({ atlas }: GraphViewIcons): Promise<Sheet> {
  if (typeof atlas !== 'string') return atlas
  const image = Object.assign(new Image(), { crossOrigin: 'anonymous', src: atlas })
  await image.decode()
  return image
}

/** One icon of the caller's sheet, in `color` when the sheet holds masks. */
function drawIcon(pen: CanvasRenderingContext2D, sheet: Sheet, cell: GraphViewIcons['mapping'][string], color: string, at: { x: number; y: number }) {
  const stamp = Object.assign(document.createElement('canvas'), { width: cell.width, height: cell.height })
  const ink = stamp.getContext('2d')
  if (!ink) return
  ink.drawImage(sheet, cell.x, cell.y, cell.width, cell.height, 0, 0, cell.width, cell.height)
  if (cell.mask) {
    ink.globalCompositeOperation = 'source-in'
    ink.fillStyle = color
    ink.fillRect(0, 0, cell.width, cell.height)
  }
  pen.drawImage(stamp, at.x, at.y, LEGEND.icon, LEGEND.icon)
}

/** The legend: a panel at the top left with one row for each item. */
async function drawLegend(pen: CanvasRenderingContext2D, scene: Scene, items: readonly GraphViewLegendItem[]) {
  const { row, pad, icon, font, inset } = LEGEND
  const { palette, icons } = scene
  const sheet = icons && items.some(i => i.icon) ? await loadedSheet(icons) : undefined
  pen.font = `500 ${font}px ${scene.font.current}`
  const width = pad * 2 + icon + 8 + Math.max(...items.map(i => pen.measureText(i.label).width))
  pen.fillStyle = palette.colorBgSecondary
  pen.strokeStyle = palette.borderStrong
  pen.beginPath()
  pen.roundRect(inset, inset, width, pad * 2 + items.length * row - (row - icon), 6)
  pen.fill()
  pen.stroke()
  pen.textBaseline = 'middle'
  items.forEach((item, n) => {
    const at = { x: inset + pad, y: inset + pad + n * row }
    const middle = at.y + icon / 2
    pen.fillStyle = item.color
    const cell = item.icon ? icons?.mapping[item.icon] : undefined
    if (item.line) pen.fillRect(at.x, middle - 1, icon, 2)
    else if (sheet && cell) drawIcon(pen, sheet, cell, item.color, at)
    else {
      pen.beginPath()
      pen.arc(at.x + icon / 2, middle, (icon / NODE_SIZE) * 9, 0, Math.PI * 2)
      pen.fill()
    }
    pen.fillStyle = palette.colorTextPrimary
    pen.fillText(item.label, at.x + icon + 8, middle)
  })
}

/** The scene in `frame` as a PNG, on the look's background, with a legend when any items are given. */
export async function graphPng(scene: Scene, positions: Float32Array, frame: Frame, legend: readonly GraphViewLegendItem[]): Promise<Blob> {
  const sheet = Object.assign(document.createElement('canvas'), { width: frame.width * PIXEL_RATIO, height: frame.height * PIXEL_RATIO })
  const pen = sheet.getContext('2d')
  if (!pen) throw new Error('The browser could not make the picture.')
  pen.fillStyle = scene.palette.colorBgPrimary
  pen.fillRect(0, 0, sheet.width, sheet.height)
  await rendered(scene, positions, frame, drawn => pen.drawImage(drawn, 0, 0, sheet.width, sheet.height))
  pen.scale(PIXEL_RATIO, PIXEL_RATIO)
  if (legend.length > 0) await drawLegend(pen, scene, legend)
  return new Promise((done, failed) => {
    sheet.toBlob(blob => (blob ? done(blob) : failed(new Error('The browser could not make the picture.'))), 'image/png')
  })
}
