import dagre from '@dagrejs/dagre'
import { forceX, forceY, forceLink, forceManyBody, forceSimulation, type Simulation, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force'
import { hexToRgb, type RGBA } from '../internal/color.js'

/** The most nodes the hierarchy layout arranges; above it a graph is drawn as a network. */
export const HIERARCHY_MAX_NODES = 2000

/** The most nodes that all carry a label; above it only selected nodes are labelled. */
export const LABEL_MAX_NODES = 1500

const DIMMED_ALPHA = 60
const LINK_DISTANCE = 110
const HIERARCHY_NODE = { width: 110, height: 50 }
/** Left to right, a node's label sits under it and needs the width of a short name. */
const HIERARCHY_NODE_LR = { width: 40, height: 70 }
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

/** A force-directed layout (d3-force) from `seed`, advanced in slices so a large graph never blocks a frame for long. */
export function networkLayout(seed: Float32Array, pairs: ReadonlyArray<[number, number]>): LayoutRun {
  const count = seed.length / 2
  const nodes: ForceNode[] = Array.from({ length: count }, (_, i) => ({ x: seed[i * 2], y: seed[i * 2 + 1] }))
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

/** The view that shows every position inside a `width` × `height` box with a margin. */
export function fitView(positions: Float32Array, width: number, height: number): { target: [number, number, number]; zoom: number } {
  if (positions.length === 0 || width <= 0 || height <= 0) return { target: [0, 0, 0], zoom: 0 }
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let i = 0; i < positions.length; i += 2) {
    minX = Math.min(minX, positions[i])
    maxX = Math.max(maxX, positions[i])
    minY = Math.min(minY, positions[i + 1])
    maxY = Math.max(maxY, positions[i + 1])
  }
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
