import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref, type RefObject } from 'react'
import { Deck, OrthographicView, type PickingInfo } from '@deck.gl/core'
import { themeFor } from '../styles/chromeTheme.js'
import { useTheme } from '../theme/useTheme.js'
import { hostWindow, useHostDocument } from '../internal/hostDocument.js'
import {
  HIERARCHY_MAX_NODES,
  LABEL_MAX_NODES,
  NODE_SIZE,
  fitView,
  hierarchyLayout,
  networkLayout,
  nextSelection,
  nodeAt,
  resolveLinks,
  ringsLayout,
  seedPositions,
  toScreen,
  type Camera,
  type LayoutRun,
  type Point,
} from './GraphView.helpers.js'
import { graphPng, releaseCanvas, shownIn, wholeFrame, type GraphDevice } from './GraphView.export.js'
import { LINKS_LAYER, drawnLinks, graphLayers, type Drawn, type Scene } from './GraphView.layers.js'

/**
 * GraphView — a graph of nodes and links: a network to analyse (who is connected to whom) or a
 * directed graph in layers (lineage, provenance, dependencies), drawn on the GPU so tens of
 * thousands of nodes stay interactive. Import it from the `staresdk/graph-view` subpath:
 * `@deck.gl/core`, `@deck.gl/layers`, `d3-force` and `@dagrejs/dagre` are optional peer
 * dependencies. For a flow the user edits, or one with data moving along its edges, use
 * `FlowCanvas`.
 *
 * Nodes and links are data: a node's `color` and `icon` and a link's `color` are the caller's
 * data colours and symbols, the same in every theme. A node with no `color` takes its `tone`
 * from the theme. A link's `label` is drawn at its middle, a `directed` link ends in an arrowhead,
 * and an `ended` link is dashed and dimmed. A node with an `icon` is drawn from the
 * caller's `icons` atlas (the sprite sheet a map uses for the same rows, so a symbol is the same
 * on the map and in the graph); a node without one is a filled circle. `dimmed` fades a node or
 * link without removing it, for rows outside a time range. The chrome (labels, default link
 * colour) follows the look and theme through `chromeTheme`; `selectionColor` is the caller's data
 * colour for the selection, the one its map uses.
 *
 * `layout`: `network` (default) is force-directed and settles over a few seconds in short slices,
 * so a large graph never freezes the page; `hierarchy` arranges nodes in layers along each
 * link's direction (`direction`: top to bottom, or left to right) and is used up to
 * `HIERARCHY_MAX_NODES` nodes, above which the graph is drawn as a network; `rings` puts
 * `centerId` in the middle and the rest on rings by how many links away they are. A node that
 * stays in the graph keeps its place when others are added or removed. The view fits the graph
 * when the set of nodes changes and when its box changes size, not when only their text or colour
 * does.
 *
 * The user drags a node, or the whole selection by one of its nodes. A dragged node stays where it
 * was put, in every layout: `onMove` reports where, and `positions` gives places back, such as
 * ones saved with the graph. A node left out of `positions` goes back to its layout's place.
 * Without `positions` the view keeps them itself until `layout` changes.
 *
 * Labels are drawn where there is room, more of them as the user zooms in, up to
 * `LABEL_MAX_NODES` nodes; above that only selected nodes are labelled.
 *
 * Selection is controlled: `selectedIds` draws a ring, a click calls `onSelect` with the new
 * selection (the clicked node; with Shift, Ctrl or ⌘ held, the selection with that node toggled;
 * empty space clears it). Shift and a drag, or a drag while `tool` is `box`, selects what the box
 * holds. A click on a link calls `onLinkClick`, a right-click on a node `onNodeMenu`. The user
 * pans by dragging and zooms with the wheel. It adds no controls of its own: `ref` gives the
 * caller's buttons `zoomBy`, `fit` and `toPng`.
 *
 * `placeholder` is shown in place of the graph while there are no nodes: the caller's
 * `EmptyState` for an empty graph, a loading state or an error.
 */
export interface GraphViewNode {
  id: string
  label?: string
  /** Second line under the label, e.g. the node's kind. */
  sublabel?: string
  /**
   * A chrome colour for a node with no data `color`: `accent` the graph's subject, `muted` no
   * longer current, `warning` / `danger` needs attention. Default `neutral`.
   */
  tone?: 'accent' | 'neutral' | 'muted' | 'warning' | 'danger'
  /** A key of `icons.mapping`. */
  icon?: string
  /** A data colour as hex (`#rrggbb`). */
  color?: string
  /** Diameter in pixels (default 22). */
  size?: number
  dimmed?: boolean
}

export interface GraphViewLink {
  id: string
  source: string
  target: string
  /** Text at the link's middle. */
  label?: string
  /** Ends in an arrowhead at `target`. */
  directed?: boolean
  /** No longer current: drawn dashed and dimmed. */
  ended?: boolean
  /** A data colour as hex (`#rrggbb`); the theme's border colour when absent. */
  color?: string
  dimmed?: boolean
}

/** A sprite sheet and where each icon sits in it (deck.gl's `iconAtlas` and `iconMapping`). */
export interface GraphViewIcons {
  atlas: HTMLCanvasElement | ImageBitmap | string
  mapping: Record<string, { x: number; y: number; width: number; height: number; mask?: boolean }>
}

/** One row of an exported picture's legend: a node's symbol or colour, or a link's line. */
export interface GraphViewLegendItem {
  label: string
  /** A data colour as hex (`#rrggbb`). */
  color: string
  /** A key of `icons.mapping`; a dot when absent. */
  icon?: string
  /** A link's line instead of a node's symbol. */
  line?: boolean
}

export type GraphViewLayout = 'network' | 'hierarchy' | 'rings'

export interface GraphViewHandle {
  /** Zooms about the middle of the view: 2 is twice as large. */
  zoomBy: (factor: number) => void
  /** Fits the view to these nodes, or to the whole graph. */
  fit: (ids?: readonly string[]) => void
  /**
   * The whole graph (`all`) or what the view shows (`view`) as a PNG, as the user arranged it. A
   * `legend` function is given the ids of the nodes in the picture.
   */
  toPng: (area: 'all' | 'view', legend?: readonly GraphViewLegendItem[] | ((shownIds: ReadonlySet<string>) => readonly GraphViewLegendItem[])) => Promise<Blob>
}

export interface GraphViewProps {
  nodes: readonly GraphViewNode[]
  links: readonly GraphViewLink[]
  icons?: GraphViewIcons
  layout?: GraphViewLayout
  /** The hierarchy's direction: top to bottom (default) or left to right. */
  direction?: 'TB' | 'LR'
  /** The `rings` layout's middle; the node with the most links when absent. */
  centerId?: string
  /** Where nodes were put, by id: they stay there in every layout. */
  positions?: ReadonlyMap<string, Point>
  /** Called when a drag ends, with where each moved node is now. */
  onMove?: (moved: Map<string, Point>) => void
  /** What a drag on empty space does: `pan` (default) or draw a selection `box`. */
  tool?: 'pan' | 'box'
  selectedIds?: readonly string[]
  /** The selection's colour as hex; the theme's selection ring when absent. */
  selectionColor?: string
  onSelect?: (ids: string[]) => void
  onLinkClick?: (id: string) => void
  /** A right-click on a node, with the pointer's place in the viewport for a `ContextMenu`. */
  onNodeMenu?: (id: string, at: { x: number; y: number }) => void
  placeholder?: ReactNode
  'aria-label': string
  style?: CSSProperties
  ref?: Ref<GraphViewHandle>
}

const SLICE_MS = 10
/** A press that moves less than this, in pixels, is a click. */
const CLICK_PX = 4

type DeckRef = RefObject<Deck<OrthographicView> | null>
type HostRef = RefObject<HTMLDivElement | null>

/** What a press, click or right-click on the canvas does, read when it happens. */
interface Actions {
  scene: Scene
  tool: 'pan' | 'box'
  selectedIds: readonly string[]
  onSelect?: GraphViewProps['onSelect']
  onLinkClick?: GraphViewProps['onLinkClick']
  onNodeMenu?: GraphViewProps['onNodeMenu']
  onMove?: GraphViewProps['onMove']
}

/** The deck.gl canvas of one mount: created once, removed on unmount. `cameraRef` follows the user's pan and zoom. */
function useDeck(host: HostRef, actions: RefObject<Actions>, cameraRef: RefObject<Camera>, onZoom: RefObject<() => void>): DeckRef {
  const deck = useRef<Deck<OrthographicView> | null>(null)
  useEffect(() => {
    if (!host.current) return
    // The canvas is this mount's own, so unmounting removes it (deck.gl leaves one it made itself).
    const canvas = host.current.ownerDocument.createElement('canvas')
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' })
    host.current.appendChild(canvas)
    let device: GraphDevice | undefined
    const created = new Deck<OrthographicView>({
      canvas,
      onDeviceInitialized: made => { device = made },
      views: new OrthographicView({}),
      initialViewState: cameraRef.current,
      controller: true,
      pickingRadius: 4,
      onViewStateChange: ({ viewState }) => {
        const zoomed = viewState.zoom !== cameraRef.current.zoom
        cameraRef.current = { target: viewState.target as Camera['target'], zoom: viewState.zoom as number }
        if (zoomed) onZoom.current()
      },
      // A press on a node never gets here: `useGraphPointer` takes it.
      onClick: (info: PickingInfo, event) => {
        const { scene, selectedIds, onSelect, onLinkClick } = actions.current
        const source = event.srcEvent
        const link = info.layer?.id === LINKS_LAYER ? drawnLinks(scene)[info.index] : undefined
        if (link && onLinkClick) onLinkClick(link.id)
        else onSelect?.(nextSelection(selectedIds, null, source.shiftKey || source.ctrlKey || source.metaKey))
      },
      getCursor: ({ isHovering, isDragging }) => (actions.current.tool === 'box' ? 'crosshair' : isDragging ? 'grabbing' : isHovering ? 'pointer' : 'grab'),
    })
    deck.current = created
    return () => {
      created.finalize()
      releaseCanvas(device)
      canvas.remove()
      deck.current = null
    }
  }, [host, actions, cameraRef, onZoom])
  return deck
}

/** Whether two sets of places are the same. */
function samePlaces(a: ReadonlyMap<string, Point>, b: ReadonlyMap<string, Point>): boolean {
  return a.size === b.size && [...a].every(([id, at]) => {
    const other = b.get(id)
    return other !== undefined && Math.abs(other[0] - at[0]) < 0.01 && Math.abs(other[1] - at[1]) < 0.01
  })
}

interface LayoutArgs extends Pick<GraphViewProps, 'positions' | 'centerId'> {
  host: HostRef
  deck: DeckRef
  cameraRef: RefObject<Camera>
  scene: Scene
  layout: GraphViewLayout
  direction: 'TB' | 'LR'
}

/** The places of these nodes, or of every node; null before the first layout. */
function placesOf(nodes: Scene['nodes'], run: LayoutRun | null, ids?: readonly string[]): Float32Array | null {
  const at = run?.positions ?? null
  if (!at || !ids) return at
  const only = new Set(ids)
  return Float32Array.from(nodes.flatMap((n, i) => (only.has(n.id) ? [at[i * 2], at[i * 2 + 1]] : [])))
}

/** Moves the view to `cameraRef`. deck.gl ignores a view state equal to the last one it was given, even after the user has panned away from it, so each carries its own time. */
function pointView(deck: DeckRef, cameraRef: RefObject<Camera>) {
  const initialViewState = { ...cameraRef.current, movedAt: performance.now() }
  deck.current?.setProps({ initialViewState })
}

/** Points the view at `places` inside the host's box; with no places it stays where it is. */
function fitHost(host: HostRef, deck: DeckRef, cameraRef: RefObject<Camera>, places: Float32Array | null) {
  const box = host.current?.getBoundingClientRect()
  if (!box || !places?.length) return
  cameraRef.current = fitView(places, box.width, box.height)
  pointView(deck, cameraRef)
}

function startLayout({ layout, direction, centerId }: Pick<LayoutArgs, 'layout' | 'direction' | 'centerId'>, { nodes, pairs }: Scene, known: ReadonlyMap<string, Point>, held: ReadonlyMap<string, Point>): LayoutRun {
  const placeHeld = (positions: Float32Array) => nodes.forEach((n, i) => { const at = held.get(n.id); if (at) positions.set(at, i * 2) })
  if (layout === 'network' || (layout === 'hierarchy' && nodes.length > HIERARCHY_MAX_NODES)) {
    const seed = seedPositions(nodes, pairs, new Map([...known, ...held]))
    return networkLayout(seed, pairs, new Set(nodes.flatMap((n, i) => (held.has(n.id) ? [i] : []))))
  }
  const centre = nodes.findIndex(n => n.id === centerId)
  const run = layout === 'rings' ? ringsLayout(nodes.length, pairs, centre < 0 ? null : centre) : hierarchyLayout(nodes.length, pairs, direction)
  placeHeld(run.positions)
  return run
}

/** Whether the user holds the pointer down anywhere on the page. */
function usePressed(): RefObject<boolean> {
  const doc = useHostDocument()
  const pressed = useRef(false)
  useEffect(() => {
    const listening = new AbortController()
    const options = { signal: listening.signal, capture: true }
    // A move with no button down follows a release the page was not told of.
    const follow = (e: PointerEvent) => { if (e.buttons === 0) pressed.current = false }
    const release = () => { pressed.current = false }
    doc.addEventListener('pointerdown', () => { pressed.current = true }, options)
    doc.addEventListener('pointermove', follow, options)
    doc.addEventListener('pointerup', release, options)
    doc.addEventListener('pointercancel', release, options)
    return () => { listening.abort(); release() }
  }, [doc])
  return pressed
}

/** Lays the graph out, draws each slice, and fits the view once the set of nodes has settled. */
function useGraphLayout({ host, deck, cameraRef, scene, layout, direction, centerId, positions }: LayoutArgs) {
  const known = useRef<ReadonlyMap<string, Point>>(new Map())
  /** Where the user, or `positions`, put nodes. */
  const held = useRef(new Map<string, Point>())
  const run = useRef<LayoutRun | null>(null)
  const settled = useRef(false)
  const frame = useRef(0)
  const sceneRef = useRef(scene)
  const drawn = useRef<Drawn>(new Map())
  const pressed = usePressed()
  const nodeKey = useMemo(() => scene.nodes.map(n => n.id).join('\u0000'), [scene.nodes])
  const linkKey = useMemo(() => scene.pairs.map(p => p.join(':')).join(','), [scene.pairs])

  const draw = useCallback(() => {
    if (run.current) deck.current?.setProps({ layers: graphLayers(sceneRef.current, run.current.positions, cameraRef.current.zoom, drawn.current) })
  }, [deck, cameraRef])

  /** Fits the view to these nodes, or to all of them. */
  const fit = useCallback((ids?: readonly string[]) => {
    fitHost(host, deck, cameraRef, placesOf(sceneRef.current.nodes, run.current, ids))
    draw()
  }, [host, deck, cameraRef, draw])

  /** Ends the layout where it is. */
  const settle = useCallback(() => {
    cancelAnimationFrame(frame.current)
    const at = run.current?.positions
    if (at) known.current = new Map(sceneRef.current.nodes.map((n, i) => [n.id, [at[i * 2], at[i * 2 + 1]]]))
    settled.current = true
  }, [])

  useEffect(() => {
    sceneRef.current = scene
    // A running layout draws the scene with its next slice.
    if (settled.current || pressed.current) draw()
  }, [scene, draw, pressed])

  // The view fits again when its box changes size (a panel opened beside it, a window resized).
  useEffect(() => {
    if (!host.current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => { if (settled.current) fit() })
    observer.observe(host.current)
    return () => observer.disconnect()
  }, [host, fit])

  /** Lays the graph out again from where its nodes are. */
  const start = useCallback(() => {
    cancelAnimationFrame(frame.current)
    const started = startLayout({ layout, direction, centerId }, sceneRef.current, known.current, held.current)
    run.current = started
    settled.current = false
    const slice = () => {
      // The layout waits while the user drags something, here or elsewhere on the page.
      if (pressed.current) {
        frame.current = requestAnimationFrame(slice)
        return
      }
      const done = started.step(SLICE_MS)
      draw()
      if (!done) {
        frame.current = requestAnimationFrame(slice)
        return
      }
      settle()
      fit()
    }
    frame.current = requestAnimationFrame(slice)
  }, [layout, direction, centerId, draw, fit, settle, pressed])

  // Without `positions`, a new layout lets go of the nodes the user put somewhere.
  const controlled = positions !== undefined
  useEffect(() => {
    if (!controlled) return () => { held.current = new Map() }
  }, [controlled, layout, direction])

  useEffect(() => {
    start()
    return () => cancelAnimationFrame(frame.current)
  }, [nodeKey, linkKey, start])

  // Places the caller gives back unchanged after a drag lay nothing out again.
  useEffect(() => {
    if (!positions || samePlaces(positions, held.current)) return
    held.current = new Map(positions)
    start()
  }, [positions, start])

  return { run, held, settled, draw, fit, settle, start }
}

interface Box {
  from: Point
  to: Point
}

type Layout = ReturnType<typeof useGraphLayout>

/** Where each node is drawn, in pixels from the host's corner. */
function screenPlaces(positions: Float32Array, camera: Camera, host: HTMLElement): Point[] {
  const { width, height } = host.getBoundingClientRect()
  return Array.from({ length: positions.length / 2 }, (_, i) => toScreen([positions[i * 2], positions[i * 2 + 1]], camera, width, height))
}

/** Follows the pointer from a press to its release: `onDrag` once it has moved, then `onEnd` with whether it had. */
function followPointer(doc: Document, start: PointerEvent, onDrag: (dx: number, dy: number) => void, onEnd: (dragged: boolean) => void) {
  let dragged = false
  const stop = new AbortController()
  const { signal } = stop
  const move = (e: PointerEvent) => {
    if (e.pointerId !== start.pointerId) return
    const [dx, dy] = [e.clientX - start.clientX, e.clientY - start.clientY]
    if (!dragged && Math.hypot(dx, dy) < CLICK_PX) return
    dragged = true
    onDrag(dx, dy)
  }
  const end = (e: PointerEvent) => {
    if (e.pointerId !== start.pointerId) return
    stop.abort()
    onEnd(dragged)
  }
  doc.addEventListener('pointermove', move, { signal })
  doc.addEventListener('pointerup', end, { signal })
  doc.addEventListener('pointercancel', end, { signal })
}

/** Dragging nodes, box selection, node clicks and right-clicks. A press it does not take pans the view. */
function useGraphPointer(host: HostRef, cameraRef: RefObject<Camera>, actions: RefObject<Actions>, { run, held, settled, draw, settle, start }: Layout): Box | null {
  const doc = useHostDocument()
  const [box, setBox] = useState<Box | null>(null)
  useEffect(() => {
    const el = host.current
    if (!el) return
    const local = (e: MouseEvent): Point => {
      const rect = el.getBoundingClientRect()
      return [e.clientX - rect.left, e.clientY - rect.top]
    }
    const pick = (e: MouseEvent): number | null => {
      const { nodes } = actions.current.scene
      return run.current && nodeAt(local(e), screenPlaces(run.current.positions, cameraRef.current, el), i => nodes[i].size ?? NODE_SIZE)
    }

    const pressNode = (e: PointerEvent, index: number) => {
      const { scene, selectedIds } = actions.current
      const id = scene.nodes[index].id
      const moving = new Set(selectedIds.includes(id) ? selectedIds : [id])
      const from = new Map(scene.nodes.flatMap((n, i) => (moving.has(n.id) ? [[n.id, [run.current!.positions[i * 2], run.current!.positions[i * 2 + 1]] as Point] as const] : [])))
      const moved = new Map<string, Point>()
      let interrupted = false
      followPointer(doc, e, (dx, dy) => {
        // A layout still running, or started by new data during the drag, waits for the release.
        if (!settled.current) {
          settle()
          interrupted = true
        }
        const scale = 2 ** cameraRef.current.zoom
        actions.current.scene.nodes.forEach((n, i) => {
          const at = from.get(n.id)
          if (!at) return
          const to: Point = [at[0] + dx / scale, at[1] + dy / scale]
          run.current?.positions.set(to, i * 2)
          moved.set(n.id, to)
          held.current.set(n.id, to)
        })
        draw()
      }, dragged => {
        if (!dragged) {
          actions.current.onSelect?.(nextSelection(actions.current.selectedIds, id, e.shiftKey || e.ctrlKey || e.metaKey))
          return
        }
        settle()
        actions.current.onMove?.(moved)
        if (interrupted) start()
      })
    }

    const pressBox = (e: PointerEvent) => {
      const from = local(e)
      let to = from
      const additive = e.shiftKey || e.ctrlKey || e.metaKey
      followPointer(doc, e, (dx, dy) => {
        to = [from[0] + dx, from[1] + dy]
        setBox({ from, to })
      }, dragged => {
        setBox(null)
        const { scene, selectedIds, onSelect } = actions.current
        if (!dragged || !run.current) {
          onSelect?.(nextSelection(selectedIds, null, additive))
          return
        }
        const [x0, x1, y0, y1] = [Math.min(from[0], to[0]), Math.max(from[0], to[0]), Math.min(from[1], to[1]), Math.max(from[1], to[1])]
        const inside = screenPlaces(run.current.positions, cameraRef.current, el).flatMap(([x, y], i) => (x >= x0 && x <= x1 && y >= y0 && y <= y1 ? [scene.nodes[i].id] : []))
        onSelect?.(additive ? [...new Set([...selectedIds, ...inside])] : inside)
      })
    }

    // In the capture phase, so a press on a node or for a box never reaches deck.gl's own pan.
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || !run.current) return
      const index = pick(e)
      if (index === null && actions.current.tool !== 'box' && !e.shiftKey) return
      e.stopPropagation()
      if (index === null) pressBox(e)
      else pressNode(e, index)
    }
    const onContextMenu = (e: MouseEvent) => {
      const index = pick(e)
      const { scene, onNodeMenu } = actions.current
      if (index === null || !onNodeMenu) return
      e.preventDefault()
      onNodeMenu(scene.nodes[index].id, { x: e.clientX, y: e.clientY })
    }
    el.addEventListener('pointerdown', onPointerDown, true)
    el.addEventListener('contextmenu', onContextMenu)
    return () => {
      el.removeEventListener('pointerdown', onPointerDown, true)
      el.removeEventListener('contextmenu', onContextMenu)
    }
  }, [host, doc, cameraRef, actions, run, held, settled, draw, settle, start])
  return box
}

/** The caller's zoom, fit and export. */
function useHandle(ref: Ref<GraphViewHandle> | undefined, { host, deck, cameraRef, scene }: Pick<LayoutArgs, 'host' | 'deck' | 'cameraRef' | 'scene'>, { run, draw, fit }: Layout) {
  useImperativeHandle(ref, () => ({
    fit,
    zoomBy: factor => {
      cameraRef.current = { ...cameraRef.current, zoom: cameraRef.current.zoom + Math.log2(factor) }
      pointView(deck, cameraRef)
      draw()
    },
    toPng: (area, legend = []) => {
      // A copy, so a layout that is still settling moves nothing while the picture is drawn.
      const at = run.current?.positions.slice() ?? new Float32Array()
      const box = host.current?.getBoundingClientRect()
      const frame = area === 'view' && box ? { camera: cameraRef.current, width: Math.round(box.width), height: Math.round(box.height) } : wholeFrame(at)
      return graphPng(scene, at, frame, typeof legend === 'function' ? legend(shownIn(scene, at, frame)) : legend)
    },
  }), [host, deck, cameraRef, scene, run, draw, fit])
}

/**
 * The label font for the canvas: the family the host element resolves `--font-sans` to, read
 * once per look and theme (a canvas cannot read a CSS custom property).
 */
function useLabelFont(host: HostRef, lookKey: string): RefObject<string> {
  const font = useRef('sans-serif')
  const win = hostWindow(useHostDocument())
  useEffect(() => {
    if (host.current) font.current = win.getComputedStyle(host.current).fontFamily || 'sans-serif'
  }, [host, win, lookKey])
  return font
}

/** The scene deck.gl draws, from the props and the look. */
function useScene(host: HostRef, { nodes, links, icons, selectedIds, selectionColor }: Pick<GraphViewProps, 'nodes' | 'links' | 'icons' | 'selectedIds' | 'selectionColor'>): Scene {
  const { theme, look } = useTheme()
  const palette = themeFor(theme, look)
  const font = useLabelFont(host, `${theme}/${look}`)
  const pairs = useMemo(() => resolveLinks(nodes, links), [nodes, links])
  const selected = useMemo(() => new Set(selectedIds ?? []), [selectedIds])
  return useMemo(
    () => ({ nodes, links, pairs, icons, selected, selectionColor: selectionColor ?? palette.appMap.selectionRing, palette, font }),
    [nodes, links, pairs, icons, selected, selectionColor, palette, font],
  )
}

const boxStyle = ({ from, to }: Box): CSSProperties => ({
  position: 'absolute',
  left: Math.min(from[0], to[0]),
  top: Math.min(from[1], to[1]),
  width: Math.abs(to[0] - from[0]),
  height: Math.abs(to[1] - from[1]),
  border: '1px dashed var(--color-text-primary)',
  boxSizing: 'border-box',
  pointerEvents: 'none',
})

export function GraphView(props: GraphViewProps) {
  const { nodes, layout = 'network', direction = 'TB', tool = 'pan', centerId, positions, selectedIds = [], onSelect, onLinkClick, onNodeMenu, onMove, placeholder, 'aria-label': ariaLabel, style, ref } = props
  const host = useRef<HTMLDivElement | null>(null)
  const cameraRef = useRef<Camera>({ target: [0, 0, 0], zoom: 0 })
  const scene = useScene(host, props)

  const actions = useRef<Actions>({ scene, tool, selectedIds })
  useEffect(() => { actions.current = { scene, tool, selectedIds, onSelect, onLinkClick, onNodeMenu, onMove } })

  const onZoom = useRef(() => {})
  const deck = useDeck(host, actions, cameraRef, onZoom)
  // Only the layout that reads one of these is laid out again when it changes.
  const laid = useGraphLayout({ host, deck, cameraRef, scene, layout, direction: layout === 'hierarchy' ? direction : 'TB', centerId: layout === 'rings' ? centerId : undefined, positions })
  const { draw } = laid
  // Zooming changes which labels have room; past the label limit none do.
  useEffect(() => { onZoom.current = nodes.length <= LABEL_MAX_NODES ? draw : () => {} }, [draw, nodes.length])
  const box = useGraphPointer(host, cameraRef, actions, laid)
  useHandle(ref, { host, deck, cameraRef, scene }, laid)

  return (
    <div role="application" aria-label={ariaLabel} className="ui-graph-view" style={{ position: 'relative', width: '100%', height: '100%', minHeight: 0, overflow: 'hidden', background: 'var(--color-bg-primary)', ...style }}>
      <div ref={host} style={{ position: 'absolute', inset: 0, fontFamily: 'var(--font-sans)', touchAction: 'none' }} />
      {box && <div style={boxStyle(box)} />}
      {nodes.length === 0 && placeholder !== undefined && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{placeholder}</div>
      )}
    </div>
  )
}
