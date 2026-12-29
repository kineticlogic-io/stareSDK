import dagre from '@dagrejs/dagre'
import { forceX, forceY, forceLink, forceManyBody, forceSimulation, type Simulation, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force'
import { hexToRgb, type RGBA } from '../internal/color.js'

/** The most nodes the hierarchy layout arranges; above it a graph is drawn as a network. */
export const HIERARCHY_MAX_NODES = 2000

/** The most nodes whose labels are drawn wherever there is room; above it only selected nodes are labelled. */
export const LABEL_MAX_NODES = 1500

/** A node's diameter in pixels when it names none. */
export const NODE_SIZE = 22
export const LABEL_SIZE = 12

const DIMMED_ALPHA = 60
const LINK_DISTANCE = 110
const HIERARCHY_NODE = { width: 110, height: 50 }
/** Left to right, a node's label sits under it and needs the width of a short name. */
const HIERARCHY_NODE_LR = { width: 40, height: 70 }
/** The rings layout: the least distance between two rings, and between two nodes on one. */
const RING_GAP = 110
const RING_NODE_GAP = 78
/** How far each ring is turned from the last, in radians, so a chain of nodes does not fall on one line. */
const RING_TURN = 0.6
const DASH = 7
const DASH_GAP = 5

export type Point = readonly [number, number]

interface GraphNodeRef {
  id: string
}

interface GraphLinkRef {
  source: string
  target: string
}

/** The links whose two ends are both nodes of the graph, as index pairs into `nodes`. */
export function resolveLinks(nodes: readonly GraphNodeRef[], links: readonly GraphLinkRef[]): Array<[number, number]> {
  const index = new Map(nodes.map((n, i) => [n.id, i]))
  const out: Array<[number, number]> = []
  for (const link of links) {
    const s = index.get(link.source)
    const t = index.get(link.target)
    if (s !== undefined && t !== undefined) out.push([s, t])
  }
  return out
}

/**
 * A start position for every node: where it was last drawn, else beside a neighbour that has a
 * position, else on a spiral around the origin. A node that stays in the graph never jumps.
 */
export function seedPositions(nodes: readonly GraphNodeRef[], pairs: ReadonlyArray<[number, number]>, known: ReadonlyMap<string, Point>): Float32Array {
  const out = new Float32Array(nodes.length * 2)
  const placed = new Uint8Array(nodes.length)
  nodes.forEach((node, i) => {
    const at = known.get(node.id)
    if (!at) return
    out.set(at, i * 2)
    placed[i] = 1
  })
  const beside = (i: number, of: number) => {
    const angle = i * 2.399963
    out[i * 2] = out[of * 2] + Math.cos(angle) * LINK_DISTANCE
    out[i * 2 + 1] = out[of * 2 + 1] + Math.sin(angle) * LINK_DISTANCE
    placed[i] = 1
  }
  for (const [s, t] of pairs) {
    if (placed[s] && !placed[t]) beside(t, s)
    else if (placed[t] && !placed[s]) beside(s, t)
  }
  for (let i = 0; i < nodes.length; i++) {
    if (placed[i]) continue
    const radius = 12 * Math.sqrt(i + 1)
    out[i * 2] = Math.cos(i * 2.399963) * radius
    out[i * 2 + 1] = Math.sin(i * 2.399963) * radius
  }
  return out
}

/** A layout that settles over several steps; `positions` is `[x0, y0, x1, y1, …]` in node order. */
export interface LayoutRun {
  positions: Float32Array
  /** Advances for up to `budgetMs`; true once the layout has settled. */
  step: (budgetMs: number) => boolean
}

type ForceNode = SimulationNodeDatum & { x: number; y: number }

/**
 * A force-directed layout (d3-force) from `seed`, advanced in slices so a large graph never blocks
 * a frame for long. The nodes in `held` stay at their seed.
 */
export function networkLayout(seed: Float32Array, pairs: ReadonlyArray<[number, number]>, held: ReadonlySet<number> = new Set()): LayoutRun {
  const count = seed.length / 2
  const nodes: ForceNode[] = Array.from({ length: count }, (_, i) => {
    const at = { x: seed[i * 2], y: seed[i * 2 + 1] }
    return held.has(i) ? { ...at, fx: at.x, fy: at.y } : at
  })
  const links: SimulationLinkDatum<ForceNode>[] = pairs.map(([source, target]) => ({ source, target }))
  const simulation: Simulation<ForceNode, SimulationLinkDatum<ForceNode>> = forceSimulation(nodes)
    .force('link', forceLink(links).distance(LINK_DISTANCE))
    .force('charge', forceManyBody().strength(-400).theta(count > 20_000 ? 1.4 : 0.9))
    .force('x', forceX(0).strength(0.04))
    .force('y', forceY(0).strength(0.04))
    .stop()
  const positions = new Float32Array(seed)
  const settled = () => simulation.alpha() < simulation.alphaMin()
  return {
    positions,
    step(budgetMs) {
      const until = performance.now() + budgetMs
      do simulation.tick()
      while (!settled() && performance.now() < until)
      nodes.forEach((node, i) => {
        positions[i * 2] = node.x
        positions[i * 2 + 1] = node.y
      })
      return settled()
    },
  }
}

/** A layered layout (dagre) along each link's direction, top to bottom or left to right; it settles at once. */
export function hierarchyLayout(count: number, pairs: ReadonlyArray<[number, number]>, direction: 'TB' | 'LR' = 'TB'): LayoutRun {
  const graph = new dagre.graphlib.Graph()
  graph.setGraph({ rankdir: direction, nodesep: 40, ranksep: direction === 'LR' ? 150 : 70 })
  graph.setDefaultEdgeLabel(() => ({}))
  for (let i = 0; i < count; i++) graph.setNode(String(i), { ...(direction === 'LR' ? HIERARCHY_NODE_LR : HIERARCHY_NODE) })
  for (const [s, t] of pairs) if (s !== t) graph.setEdge(String(s), String(t))
  dagre.layout(graph)
  const positions = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    const at = graph.node(String(i)) as { x: number; y: number }
    positions[i * 2] = at.x
    positions[i * 2 + 1] = at.y
  }
  return { positions, step: () => true }
}

/** Every node's neighbours, by index. */
function neighbours(count: number, pairs: ReadonlyArray<[number, number]>): Array<Set<number>> {
  const near = Array.from({ length: count }, () => new Set<number>())
  for (const [s, t] of pairs) {
    if (s === t) continue
    near[s].add(t)
    near[t].add(s)
  }
  return near
}

/** Which ring each node is on: how many links it is from `centre`; what the centre cannot reach shares the last ring. */
function ringsFrom(centre: number, near: ReadonlyArray<ReadonlySet<number>>): number[][] {
  const seen = new Set([centre])
  const rings = [[centre]]
  for (;;) {
    const next: number[] = []
    for (const i of rings[rings.length - 1]) {
      for (const n of near[i]) {
        if (seen.has(n)) continue
        seen.add(n)
        next.push(n)
      }
    }
    if (next.length === 0) break
    rings.push(next)
  }
  const apart = near.flatMap((_, i) => (seen.has(i) ? [] : [i]))
  return apart.length > 0 ? [...rings, apart] : rings
}

/** Rings around `centre` (the node with the most neighbours when null), one for each link away from it; it settles at once. */
export function ringsLayout(count: number, pairs: ReadonlyArray<[number, number]>, centre: number | null): LayoutRun {
  const positions = new Float32Array(count * 2)
  if (count > 0) {
    const near = neighbours(count, pairs)
    const middle = centre ?? near.reduce((most, set, i) => (set.size > near[most].size ? i : most), 0)
    let radius = 0
    ringsFrom(middle, near).forEach((ring, step) => {
      if (step > 0) radius = Math.max(radius + RING_GAP, (ring.length * RING_NODE_GAP) / (Math.PI * 2))
      ring.forEach((i, n) => {
        const angle = (n / ring.length) * Math.PI * 2 - Math.PI / 2 + step * RING_TURN
        positions.set([Math.cos(angle) * radius, Math.sin(angle) * radius], i * 2)
      })
    })
  }
  return { positions, step: () => true }
}

/** Where the view looks: the graph point at its centre, and its zoom (each step doubles the scale). */
export interface Camera {
  target: [number, number, number]
  zoom: number
}

/** A graph point in pixels from the top left of a `width` × `height` view. */
export function toScreen(point: Point, camera: Camera, width: number, height: number): Point {
  const scale = 2 ** camera.zoom
  return [(point[0] - camera.target[0]) * scale + width / 2, (point[1] - camera.target[1]) * scale + height / 2]
}

/** The drawn node under a pixel, or null: the last drawn when several are. */
export function nodeAt(pixel: Point, screen: readonly Point[], sizeOf: (index: number) => number, slack = 3): number | null {
  for (let i = screen.length - 1; i >= 0; i--) {
    if (Math.hypot(screen[i][0] - pixel[0], screen[i][1] - pixel[1]) <= sizeOf(i) / 2 + slack) return i
  }
  return null
}

/** The smallest box around `positions`. */
export function boundsOf(positions: Float32Array): { minX: number; minY: number; maxX: number; maxY: number } {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let i = 0; i < positions.length; i += 2) {
    minX = Math.min(minX, positions[i])
    maxX = Math.max(maxX, positions[i])
    minY = Math.min(minY, positions[i + 1])
    maxY = Math.max(maxY, positions[i + 1])
  }
  return { minX, minY, maxX, maxY }
}

/** A label's text and where its node is drawn, in pixels. */
export interface LabelBox {
  at: Point
  size: number
  text: string
  sublabel?: string
  /** Drawn whatever it covers, such as a selected node's. */
  always: boolean
}

interface Rect {
  of: number
  x0: number
  x1: number
  y0: number
  y1: number
}

const overlaps = (a: Rect, b: Rect) => a.of !== b.of && a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0

/** The labels that fit without covering a node or another label: the ones always drawn first, then the largest nodes'. */
export function roomForLabels(boxes: readonly LabelBox[]): Set<number> {
  const taken: Rect[] = boxes.map(({ at, size }, of) => ({ of, x0: at[0] - size / 2, x1: at[0] + size / 2, y0: at[1] - size / 2, y1: at[1] + size / 2 }))
  const order = boxes.map((_, i) => i).sort((a, b) => Number(boxes[b].always) - Number(boxes[a].always) || boxes[b].size - boxes[a].size)
  const shown = new Set<number>()
  for (const of of order) {
    const { at, size, text, sublabel = '', always } = boxes[of]
    const half = (Math.max(text.length, sublabel.length) * LABEL_SIZE * 0.56) / 2
    const top = at[1] + size / 2 + 6
    const rect = { of, x0: at[0] - half, x1: at[0] + half, y0: top, y1: top + (sublabel ? 2 : 1) * (LABEL_SIZE + 2) }
    if (!always && taken.some(t => overlaps(t, rect))) continue
    taken.push(rect)
    shown.add(of)
  }
  return shown
}

/** The view that shows every position inside a `width` × `height` box with a margin. */
export function fitView(positions: Float32Array, width: number, height: number): Camera {
  if (positions.length === 0 || width <= 0 || height <= 0) return { target: [0, 0, 0], zoom: 0 }
  const { minX, minY, maxX, maxY } = boundsOf(positions)
  const margin = 60
  const scale = Math.min((width - margin * 2) / Math.max(maxX - minX, 1), (height - margin * 2) / Math.max(maxY - minY, 1))
  return { target: [(minX + maxX) / 2, (minY + maxY) / 2, 0], zoom: Math.min(Math.log2(Math.max(scale, 1e-6)), 1) }
}

/** `[x0, y0, x1, y1]` per link, the two ends' positions, for a line layer's binary attributes. */
export function linkPositions(positions: Float32Array, pairs: ReadonlyArray<[number, number]>): Float32Array {
  const out = new Float32Array(pairs.length * 4)
  pairs.forEach(([s, t], i) => {
    out[i * 4] = positions[s * 2]
    out[i * 4 + 1] = positions[s * 2 + 1]
    out[i * 4 + 2] = positions[t * 2]
    out[i * 4 + 3] = positions[t * 2 + 1]
  })
  return out
}

/** The links in `which` (indices into `ends`) as dashes: `[x0, y0, x1, y1]` per dash. */
export function dashSegments(ends: Float32Array, which: readonly number[]): Float32Array {
  const out: number[] = []
  for (const i of which) {
    const [x0, y0, x1, y1] = [ends[i * 4], ends[i * 4 + 1], ends[i * 4 + 2], ends[i * 4 + 3]]
    const length = Math.hypot(x1 - x0, y1 - y0)
    for (let at = 0; at < length; at += DASH + DASH_GAP) {
      const [a, b] = [at / length, Math.min(at + DASH, length) / length]
      out.push(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)
    }
  }
  return new Float32Array(out)
}

/** A node or link colour: its own data colour, else the theme's `fallback`; dimmed lowers its alpha. */
export function drawColor(color: string | undefined, fallback: string, dimmed: boolean | undefined): RGBA {
  const [r, g, b] = hexToRgb(color ?? fallback, hexToRgb(fallback))
  return [r, g, b, dimmed ? DIMMED_ALPHA : 255]
}

/** The selection after a click on `id` (null for empty space): replaced, or toggled when `additive`. */
export function nextSelection(selected: readonly string[], id: string | null, additive: boolean): string[] {
  if (id === null) return additive ? [...selected] : []
  if (!additive) return [id]
  return selected.includes(id) ? selected.filter(s => s !== id) : [...selected, id]
}
