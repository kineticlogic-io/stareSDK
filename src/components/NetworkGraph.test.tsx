// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { NetworkGraph, type NetworkGraphLink, type NetworkGraphNode } from './NetworkGraph.js'
import { fitView, hierarchyLayout, networkLayout, nextSelection, resolveLinks, seedPositions } from './NetworkGraph.helpers.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

interface FakeLayer { id: string; props: { data: unknown } }
interface DeckProps {
  layers?: Array<FakeLayer | null>
  onClick?: (info: { object?: number }, event: { srcEvent: Partial<MouseEvent> }) => void
}

// jsdom has no WebGL: the canvas is replaced by a recorder of what the component hands deck.gl.
const decks = vi.hoisted(() => [] as Array<{ props: DeckProps; finalized: boolean }>)
vi.mock('@deck.gl/core', () => ({
  OrthographicView: class {},
  Deck: class {
    props: DeckProps
    finalized = false
    constructor(props: DeckProps) {
      this.props = props
      decks.push(this)
    }
    setProps(next: DeckProps) {
      this.props = { ...this.props, ...next }
    }
    finalize() {
      this.finalized = true
    }
  },
}))
vi.mock('@deck.gl/layers', () => {
  const layer = class {
    id: string
    props: { data: unknown }
    constructor(props: { id: string; data: unknown }) {
      this.id = props.id
      this.props = props
    }
  }
  return { IconLayer: layer, LineLayer: layer, ScatterplotLayer: layer, TextLayer: layer }
})

const cleanups: Array<() => void> = []
afterEach(() => {
  cleanups.splice(0).forEach(f => f())
  decks.length = 0
  vi.useRealTimers()
})

const nodes: NetworkGraphNode[] = [
  { id: 'a', label: 'Alpha' },
  { id: 'b', label: 'Bravo' },
  { id: 'c', label: 'Charlie' },
]
const links: NetworkGraphLink[] = [
  { id: 'ab', source: 'a', target: 'b' },
  { id: 'bc', source: 'b', target: 'c' },
  { id: 'gone', source: 'a', target: 'missing' },
]

function mount(ui: React.ReactElement) {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  act(() => root.render(ui))
  cleanups.push(() => {
    act(() => root.unmount())
    host.remove()
  })
  return { host, rerender: (next: React.ReactElement) => act(() => root.render(next)) }
}

/** Runs animation frames until the layout has settled. */
function settle() {
  act(() => {
    vi.advanceTimersByTime(5000)
  })
}

function layerData(id: string): unknown {
  return decks[0].props.layers?.find(l => l?.id === id)?.props.data
}

describe('graph helpers', () => {
  it('drops a link whose end is not a node', () => {
    expect(resolveLinks(nodes, links)).toEqual([[0, 1], [1, 2]])
  })

  it('keeps the place of a node that stays and puts a new node beside its neighbour', () => {
    const seeded = seedPositions(nodes, [[0, 1], [1, 2]], new Map([['a', [100, 200]]]))
    expect([seeded[0], seeded[1]]).toEqual([100, 200])
    expect(Math.hypot(seeded[2] - 100, seeded[3] - 200)).toBeLessThan(200)
  })

  it('settles a network layout with every node at a finite, distinct place', () => {
    const run = networkLayout(seedPositions(nodes, [[0, 1], [1, 2]], new Map()), [[0, 1], [1, 2]])
    let guard = 0
    while (!run.step(50) && guard++ < 1000);
    expect([...run.positions].every(Number.isFinite)).toBe(true)
    expect(new Set([0, 1, 2].map(i => `${run.positions[i * 2]},${run.positions[i * 2 + 1]}`)).size).toBe(3)
  })

  it('puts each link target on a lower layer in a hierarchy', () => {
    const run = hierarchyLayout(3, [[0, 1], [1, 2]])
    expect(run.step(10)).toBe(true)
    expect(run.positions[3]).toBeGreaterThan(run.positions[1])
    expect(run.positions[5]).toBeGreaterThan(run.positions[3])
  })

  it('fits the view to the graph and stays at the origin for an empty one', () => {
    expect(fitView(new Float32Array(), 800, 600)).toEqual({ target: [0, 0, 0], zoom: 0 })
    const view = fitView(new Float32Array([0, 0, 1600, 0]), 800, 600)
    expect(view.target).toEqual([800, 0, 0])
    expect(view.zoom).toBeLessThan(0)
  })

  it('selects one node, toggles with a modifier and clears on empty space', () => {
    expect(nextSelection(['a'], 'b', false)).toEqual(['b'])
    expect(nextSelection(['a'], 'b', true)).toEqual(['a', 'b'])
    expect(nextSelection(['a', 'b'], 'a', true)).toEqual(['b'])
    expect(nextSelection(['a'], null, false)).toEqual([])
    expect(nextSelection(['a'], null, true)).toEqual(['a'])
  })
})

describe('NetworkGraph', () => {
  it('names the region and shows the placeholder only while there are no nodes', () => {
    const { host, rerender } = mount(<NetworkGraph aria-label="Contacts" nodes={[]} links={[]} placeholder={<p>No rows yet</p>} />)
    expect(host.querySelector('[aria-label="Contacts"]')).not.toBeNull()
    expect(host.textContent).toContain('No rows yet')
    rerender(<NetworkGraph aria-label="Contacts" nodes={nodes} links={links} placeholder={<p>No rows yet</p>} />)
    expect(host.textContent).not.toContain('No rows yet')
  })

  it('draws every node, the links between them and a label each', () => {
    mount(<NetworkGraph aria-label="Contacts" nodes={nodes} links={links} />)
    settle()
    expect(layerData('circles')).toEqual([0, 1, 2])
    expect(layerData('labels')).toEqual([0, 1, 2])
    expect((layerData('links') as { length: number }).length).toBe(2)
  })

  it('draws a node with an icon from the atlas and the rest as circles', () => {
    const icons = { atlas: 'atlas.png', mapping: { ship: { x: 0, y: 0, width: 32, height: 32 } } }
    mount(<NetworkGraph aria-label="Contacts" nodes={[{ id: 'a', icon: 'ship' }, { id: 'b' }]} links={[]} icons={icons} />)
    settle()
    expect(layerData('icons')).toEqual([0])
    expect(layerData('circles')).toEqual([1])
  })

  it('rings the selected nodes', () => {
    mount(<NetworkGraph aria-label="Contacts" nodes={nodes} links={links} selectedIds={['b']} />)
    settle()
    expect(layerData('selection')).toEqual([1])
  })

  it('reports a click as the new selection', () => {
    const onSelect = vi.fn()
    mount(<NetworkGraph aria-label="Contacts" nodes={nodes} links={links} selectedIds={['a']} onSelect={onSelect} />)
    settle()
    decks[0].props.onClick?.({ object: 1 }, { srcEvent: {} })
    expect(onSelect).toHaveBeenLastCalledWith(['b'])
    decks[0].props.onClick?.({ object: 2 }, { srcEvent: { shiftKey: true } })
    expect(onSelect).toHaveBeenLastCalledWith(['a', 'c'])
    decks[0].props.onClick?.({}, { srcEvent: {} })
    expect(onSelect).toHaveBeenLastCalledWith([])
  })

  it('keeps one canvas across data changes and releases it on unmount', () => {
    const { rerender } = mount(<NetworkGraph aria-label="Contacts" nodes={nodes} links={links} />)
    rerender(<NetworkGraph aria-label="Contacts" nodes={nodes.slice(0, 2)} links={links} />)
    settle()
    expect(decks).toHaveLength(1)
    expect(layerData('circles')).toEqual([0, 1])
    cleanups.splice(0).forEach(f => f())
    expect(decks[0].finalized).toBe(true)
  })
})
