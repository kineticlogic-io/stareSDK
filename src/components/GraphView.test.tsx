// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act, createRef } from 'react'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { GraphView, type GraphViewHandle, type GraphViewLink, type GraphViewNode } from './GraphView.js'
import { boundsOf, dashSegments, fitView, hierarchyLayout, networkLayout, nextSelection, nodeAt, resolveLinks, ringsLayout, roomForLabels, seedPositions, toScreen } from './GraphView.helpers.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

interface FakeLayer { id: string; props: { data: unknown; getPosition?: (index: number) => [number, number]; getLineColor?: unknown; updateTriggers?: Record<string, unknown> } }
interface DeckProps {
  canvas?: HTMLCanvasElement
  layers?: Array<FakeLayer | null>
  initialViewState?: { target: number[]; zoom: number }
  onAfterRender?: () => void
  onDeviceInitialized?: (device: unknown) => void
  onClick?: (info: { index?: number; layer?: { id: string } }, event: { srcEvent: Partial<MouseEvent> }) => void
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

// jsdom lays nothing out: every element fills the view.
const VIEW = { width: 800, height: 600 }
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, VIEW.width, VIEW.height))
})

const cleanups: Array<() => void> = []
afterEach(() => {
  vi.restoreAllMocks()
  cleanups.splice(0).forEach(f => f())
  decks.length = 0
  vi.useRealTimers()
})

const nodes: GraphViewNode[] = [
  { id: 'a', label: 'Alpha' },
  { id: 'b', label: 'Bravo' },
  { id: 'c', label: 'Charlie' },
]
const links: GraphViewLink[] = [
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

const layer = (id: string) => decks[0].props.layers?.find(l => l?.id === id)
const layerData = (id: string): unknown => layer(id)?.props.data
const placeOf = (index: number) => layer('circles')?.props.getPosition?.(index)

const PLACES = new Map<string, [number, number]>([['a', [0, 0]], ['b', [100, 0]], ['c', [200, 0]]])
const canvasOf = (host: HTMLElement) => host.querySelector('canvas')!
/** Where a node is drawn, in the view's pixels. */
const onScreen = (index: number) => toScreen(placeOf(index)!, decks[0].props.initialViewState as Parameters<typeof toScreen>[1], VIEW.width, VIEW.height) as [number, number]

/** Presses at `from`, moves to `to` and releases. */
function drag(host: HTMLElement, from: readonly [number, number], to: readonly [number, number], keys: MouseEventInit = {}) {
  const at = ([clientX, clientY]: readonly [number, number]) => ({ bubbles: true, button: 0, clientX, clientY, ...keys })
  act(() => {
    canvasOf(host).dispatchEvent(new MouseEvent('pointerdown', at(from)))
    if (from !== to) document.dispatchEvent(new MouseEvent('pointermove', at(to)))
    document.dispatchEvent(new MouseEvent('pointerup', at(to)))
  })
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

  it('lays a hierarchy out left to right when asked', () => {
    const run = hierarchyLayout(3, [[0, 1], [1, 2]], 'LR')
    expect(run.positions[2]).toBeGreaterThan(run.positions[0])
    expect(run.positions[4]).toBeGreaterThan(run.positions[2])
  })

  it('puts each node on the ring of its distance from the centre, and unreachable ones on the last', () => {
    const run = ringsLayout(5, [[0, 1], [1, 2], [2, 3]], 1)
    const radius = (i: number) => Math.hypot(run.positions[i * 2], run.positions[i * 2 + 1])
    expect(radius(1)).toBe(0)
    expect(radius(0)).toBeCloseTo(radius(2))
    expect(radius(3)).toBeGreaterThan(radius(2))
    expect(radius(4)).toBeGreaterThan(radius(3))
    expect(ringsLayout(0, [], null).positions).toHaveLength(0)
  })

  it('leaves held nodes where they are while the network settles around them', () => {
    const run = networkLayout(new Float32Array([0, 0, 5, 5, 10, 0]), [[0, 1], [1, 2]], new Set([1]))
    while (!run.step(50));
    expect([run.positions[2], run.positions[3]]).toEqual([5, 5])
    expect(boundsOf(run.positions).maxX).toBeGreaterThan(10)
  })

  it('finds the top node under a pixel', () => {
    expect(nodeAt([10, 10], [[10, 10], [12, 10], [80, 10]], () => 20)).toBe(1)
    expect(nodeAt([50, 50], [[10, 10]], () => 20)).toBeNull()
  })

  it('leaves out a label that would cover a node or another label, but never one always drawn', () => {
    const box = (x: number, always = false) => ({ at: [x, 0] as const, size: 20, text: 'A long name', always })
    expect([...roomForLabels([box(0), box(30), box(300)])].sort()).toEqual([0, 2])
    expect([...roomForLabels([box(0), box(30, true), box(300)])].sort()).toEqual([1, 2])
  })

  it('cuts an ended link into dashes along its length', () => {
    const dashes = dashSegments(new Float32Array([0, 0, 24, 0]), [0])
    expect([...dashes]).toEqual([0, 0, 7, 0, 12, 0, 19, 0])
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

describe('GraphView', () => {
  it('names the region and shows the placeholder only while there are no nodes', () => {
    const { host, rerender } = mount(<GraphView aria-label="Contacts" nodes={[]} links={[]} placeholder={<p>No rows yet</p>} />)
    expect(host.querySelector('[aria-label="Contacts"]')).not.toBeNull()
    expect(host.textContent).toContain('No rows yet')
    rerender(<GraphView aria-label="Contacts" nodes={nodes} links={links} placeholder={<p>No rows yet</p>} />)
    expect(host.textContent).not.toContain('No rows yet')
  })

  it('draws every node, the links between them and a label each', () => {
    mount(<GraphView aria-label="Contacts" nodes={nodes} links={links} />)
    settle()
    expect(layerData('circles')).toEqual([0, 1, 2])
    expect(layerData('labels')).toEqual([0, 1, 2])
    expect((layerData('links') as { length: number }).length).toBe(2)
  })

  it('draws a node with an icon from the atlas and the rest as circles', () => {
    const icons = { atlas: 'atlas.png', mapping: { ship: { x: 0, y: 0, width: 32, height: 32 } } }
    mount(<GraphView aria-label="Contacts" nodes={[{ id: 'a', icon: 'ship' }, { id: 'b' }]} links={[]} icons={icons} />)
    settle()
    expect(layerData('icons')).toEqual([0])
    expect(layerData('circles')).toEqual([1])
  })

  it('draws an ended link as dashes, and link text and second label lines where given', () => {
    const marked = [{ id: 'ab', source: 'a', target: 'b', label: 'REPORTS_FOR' }, { id: 'bc', source: 'b', target: 'c', ended: true }]
    mount(<GraphView aria-label="Lineage" nodes={[{ ...nodes[0], sublabel: 'source track' }, nodes[1], nodes[2]]} links={marked} layout="hierarchy" direction="LR" />)
    settle()
    expect((layerData('ended-links') as { length: number }).length).toBeGreaterThan(0)
    expect(layerData('link-labels')).toEqual([0])
    expect(layerData('sublabels')).toEqual([0])
  })

  it('sends new colours alone when the data only changes colour', () => {
    const named: GraphViewLink[] = [{ ...links[0], label: 'met', directed: true }, { ...links[1], ended: true }]
    const { rerender } = mount(<GraphView aria-label="Contacts" nodes={nodes} links={named} positions={PLACES} />)
    settle()
    const rows = ['circles', 'labels', 'link-labels', 'arrowheads']
    const sent = () => ({
      rows: rows.map(layerData),
      places: rows.map(id => layer(id)?.props.updateTriggers?.getPosition),
      text: ['labels', 'link-labels'].map(id => layer(id)?.props.updateTriggers?.getText),
      ends: ['links', 'ended-links'].map(id => (layerData(id) as { attributes: Record<string, unknown> }).attributes.getSourcePosition),
    })
    const before = sent()
    const colors = layer('circles')?.props.updateTriggers?.getFillColor
    rerender(<GraphView aria-label="Contacts" nodes={nodes.map(n => ({ ...n, dimmed: true }))} links={named.map(l => ({ ...l, dimmed: true }))} positions={PLACES} />)
    const after = sent()
    for (const part of ['rows', 'places', 'text', 'ends'] as const) after[part].forEach((value, i) => expect(value).toBe(before[part][i]))
    expect(layer('circles')?.props.updateTriggers?.getFillColor).not.toEqual(colors)
  })

  it('sends a moved node\'s place, and a renamed node\'s label, again', () => {
    const { rerender } = mount(<GraphView aria-label="Contacts" nodes={nodes} links={links} positions={PLACES} />)
    settle()
    const triggers = () => layer('labels')?.props.updateTriggers
    const before = triggers()
    rerender(<GraphView aria-label="Contacts" nodes={[{ ...nodes[0], label: 'Able' }, nodes[1], nodes[2]]} links={links} positions={PLACES} />)
    expect(triggers()?.getText).not.toBe(before?.getText)
    expect(triggers()?.getPosition).toBe(before?.getPosition)
    rerender(<GraphView aria-label="Contacts" nodes={nodes} links={links} positions={new Map([...PLACES, ['a', [0, 50]]])} />)
    settle()
    expect(triggers()?.getPosition).not.toBe(before?.getPosition)
    expect(placeOf(0)).toEqual([0, 50])
  })

  it('rings the selected nodes in the selection colour', () => {
    mount(<GraphView aria-label="Contacts" nodes={nodes} links={links} selectedIds={['b']} selectionColor="#ffd400" />)
    settle()
    expect(layerData('selection')).toEqual([1])
    expect(layer('selection')?.props.getLineColor).toEqual([255, 212, 0])
  })

  it('reports a click on a node as the new selection, and one on empty space or a link to its own handler', () => {
    const onSelect = vi.fn()
    const onLinkClick = vi.fn()
    const { host } = mount(<GraphView aria-label="Contacts" nodes={nodes} links={links} selectedIds={['a']} onSelect={onSelect} onLinkClick={onLinkClick} positions={PLACES} />)
    settle()
    drag(host, onScreen(1), onScreen(1))
    expect(onSelect).toHaveBeenLastCalledWith(['b'])
    drag(host, onScreen(2), onScreen(2), { shiftKey: true })
    expect(onSelect).toHaveBeenLastCalledWith(['a', 'c'])
    decks[0].props.onClick?.({}, { srcEvent: {} })
    expect(onSelect).toHaveBeenLastCalledWith([])
    decks[0].props.onClick?.({ index: 1, layer: { id: 'links' } }, { srcEvent: {} })
    expect(onLinkClick).toHaveBeenCalledWith('bc')
    expect(onSelect).toHaveBeenCalledTimes(3)
  })

  it('moves a dragged node, or the whole selection by one of its nodes, and reports where they are', () => {
    const onMove = vi.fn()
    const view = (selectedIds: string[]) => <GraphView aria-label="Contacts" nodes={nodes} links={links} selectedIds={selectedIds} onMove={onMove} positions={PLACES} />
    const { host, rerender } = mount(view([]))
    settle()
    const [x, y] = onScreen(1)
    drag(host, [x, y], [x + 40, y + 20])
    const scale = 2 ** decks[0].props.initialViewState!.zoom
    const at = (onMove.mock.lastCall![0] as Map<string, [number, number]>).get('b')!
    expect(at[0]).toBeCloseTo(100 + 40 / scale, 2)
    expect(at[1]).toBeCloseTo(20 / scale, 2)
    rerender(view(['a', 'c']))
    drag(host, onScreen(0), [onScreen(0)[0] + 10, onScreen(0)[1]])
    expect([...(onMove.mock.lastCall![0] as Map<string, unknown>).keys()]).toEqual(['a', 'c'])
  })

  it('follows the dragged node by id when the data changes under the drag', () => {
    const onMove = vi.fn()
    const view = (shown: GraphViewNode[]) => <GraphView aria-label="Contacts" nodes={shown} links={links} onMove={onMove} positions={PLACES} />
    const { host, rerender } = mount(view(nodes))
    settle()
    const [x, y] = onScreen(2)
    const send = (type: string, target: EventTarget, dx: number) => act(() => { target.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, clientX: x + dx, clientY: y })) })
    send('pointerdown', canvasOf(host), 0)
    send('pointermove', document, 10)
    rerender(view([nodes[0], nodes[2]]))
    send('pointermove', document, 40)
    send('pointerup', document, 40)
    settle()
    expect([...(onMove.mock.lastCall![0] as Map<string, unknown>).keys()]).toEqual(['c'])
    expect(placeOf(0)).toEqual([0, 0])
  })

  it('finishes a layout that a drag interrupted', () => {
    const { host } = mount(<GraphView aria-label="Contacts" nodes={nodes} links={links} />)
    // Pressed before the first slice, so the nodes are still where they start.
    const seeds = seedPositions(nodes, resolveLinks(nodes, links), new Map())
    const [x, y] = toScreen([seeds[0], seeds[1]], { target: [0, 0, 0], zoom: 0 }, VIEW.width, VIEW.height)
    drag(host, [x, y], [x + 50, y])
    settle()
    expect(placeOf(2)).not.toEqual([seeds[4], seeds[5]])
    expect(decks[0].props.initialViewState!.target).not.toEqual([0, 0, 0])
  })

  it('waits with the layout while the pointer is held anywhere on the page, but shows new data', () => {
    const { rerender } = mount(<GraphView aria-label="Contacts" nodes={nodes} links={links} />)
    const press = (type: string) => act(() => { document.body.dispatchEvent(new MouseEvent(type, { bubbles: true })) })
    press('pointerdown')
    settle()
    expect(layer('circles')).toBeUndefined()
    rerender(<GraphView aria-label="Contacts" nodes={[{ ...nodes[0], label: 'Able' }, nodes[1], nodes[2]]} links={links} />)
    expect(layer('labels')?.props.updateTriggers?.getText).toContain('Able')
    const at = placeOf(0)
    press('pointerup')
    settle()
    expect(placeOf(0)).not.toEqual(at)
  })

  it('lays nothing out again for a new centerId unless the layout is rings', () => {
    const view = (layout: 'network' | 'rings', centerId: string) => <GraphView aria-label="Contacts" nodes={nodes} links={links} layout={layout} centerId={centerId} />
    const { rerender } = mount(view('network', 'a'))
    settle()
    const fitted = decks[0].props.initialViewState
    rerender(view('network', 'c'))
    settle()
    expect(decks[0].props.initialViewState).toBe(fitted)
    rerender(view('rings', 'c'))
    settle()
    expect(Math.hypot(...placeOf(2)!)).toBe(0)
  })

  it('keeps given positions in every layout, and returns a node left out of them to its layout', () => {
    const view = (positions: ReadonlyMap<string, [number, number]>) => <GraphView aria-label="Contacts" nodes={nodes} links={links} layout="hierarchy" positions={positions} />
    const { rerender } = mount(view(new Map([['c', [500, 500]]])))
    settle()
    expect(placeOf(2)).toEqual([500, 500])
    rerender(view(new Map()))
    settle()
    expect(placeOf(2)).not.toEqual([500, 500])
  })

  it('selects what a box holds with Shift and a drag, or with the box tool', () => {
    const onSelect = vi.fn()
    const view = (tool: 'pan' | 'box') => <GraphView aria-label="Contacts" nodes={nodes} links={links} selectedIds={['c']} onSelect={onSelect} tool={tool} positions={PLACES} />
    const { host, rerender } = mount(view('pan'))
    settle()
    const [from, to] = [[onScreen(0)[0] - 30, 200], [onScreen(1)[0] + 30, 400]] as Array<[number, number]>
    drag(host, from, to)
    expect(onSelect).not.toHaveBeenCalled()
    drag(host, from, to, { shiftKey: true })
    expect(onSelect).toHaveBeenLastCalledWith(['c', 'a', 'b'])
    rerender(view('box'))
    drag(host, from, to)
    expect(onSelect).toHaveBeenLastCalledWith(['a', 'b'])
  })

  it('opens the node menu on a right-click, and leaves one on empty space to the page', () => {
    const onNodeMenu = vi.fn()
    const { host } = mount(<GraphView aria-label="Contacts" nodes={nodes} links={links} onNodeMenu={onNodeMenu} positions={PLACES} />)
    settle()
    const [x, y] = onScreen(1)
    act(() => { canvasOf(host).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 5, clientY: 5 })) })
    expect(onNodeMenu).not.toHaveBeenCalled()
    act(() => { canvasOf(host).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: x, clientY: y })) })
    expect(onNodeMenu).toHaveBeenCalledWith('b', { x, y })
  })

  it('ends a directed link in an arrowhead', () => {
    mount(<GraphView aria-label="Contacts" nodes={nodes} links={[{ ...links[0], directed: true }, links[1]]} />)
    settle()
    expect(layerData('arrowheads')).toEqual([0])
  })

  it('zooms and fits from its handle', () => {
    const view = createRef<GraphViewHandle>()
    mount(<GraphView ref={view} aria-label="Contacts" nodes={nodes} links={links} positions={PLACES} />)
    settle()
    const fitted = decks[0].props.initialViewState!.zoom
    act(() => view.current!.zoomBy(2))
    expect(decks[0].props.initialViewState!.zoom).toBeCloseTo(fitted + 1)
    act(() => view.current!.fit([]))
    expect(decks[0].props.initialViewState!.zoom).toBeCloseTo(fitted + 1)
    act(() => view.current!.fit(['b']))
    expect(decks[0].props.initialViewState!.target).toEqual([100, 0, 0])
    const last = decks[0].props.initialViewState
    vi.advanceTimersByTime(10)
    act(() => view.current!.fit(['b']))
    // deck.gl drops a view state equal to the last, so the same fit must differ to undo a pan.
    expect(decks[0].props.initialViewState).not.toEqual(last)
  })

  it('gives a legend function the nodes in the picture, draws its symbols and lets go of the picture\'s canvas', async () => {
    const pen = { fillRect: vi.fn(), drawImage: vi.fn(), scale: vi.fn(), measureText: () => ({ width: 40 }), beginPath: vi.fn(), roundRect: vi.fn(), fill: vi.fn(), stroke: vi.fn(), arc: vi.fn(), fillText: vi.fn() }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen as never)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(done => done(new Blob(['png'])))
    const decode = vi.fn(() => Promise.resolve())
    vi.stubGlobal('Image', class { decode = decode })
    const view = createRef<GraphViewHandle>()
    const icons = { atlas: 'atlas.png', mapping: { ship: { x: 0, y: 0, width: 32, height: 32 } } }
    mount(<GraphView ref={view} aria-label="Contacts" nodes={nodes} links={links} positions={PLACES} icons={icons} />)
    settle()
    act(() => { view.current!.fit(['a']); view.current!.zoomBy(64) })
    const legend = vi.fn((shown: ReadonlySet<string>) => [...shown].map(label => ({ label, color: '#ff0000', icon: 'ship' })))
    const made = view.current!.toPng('view', legend)
    const [, picture] = decks
    const destroy = vi.fn()
    picture.props.onDeviceInitialized!({ getDefaultCanvasContext: () => ({ destroy }) })
    picture.props.canvas!.width = VIEW.width
    for (const l of picture.props.layers!) if (l) Object.assign(l, { isLoaded: true })
    picture.props.onAfterRender!()
    await made
    expect([...legend.mock.calls[0][0]]).toEqual(['a'])
    expect(decode).toHaveBeenCalledOnce()
    expect(pen.fillText).toHaveBeenCalledWith('a', expect.any(Number), expect.any(Number))
    expect(pen.arc).not.toHaveBeenCalled()
    expect(destroy).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
  })

  it('keeps one canvas across data changes and releases it on unmount', () => {
    const { rerender } = mount(<GraphView aria-label="Contacts" nodes={nodes} links={links} />)
    rerender(<GraphView aria-label="Contacts" nodes={nodes.slice(0, 2)} links={links} />)
    settle()
    expect(decks).toHaveLength(1)
    expect(decks[0].props.canvas?.isConnected).toBe(true)
    expect(layerData('circles')).toEqual([0, 1])
    cleanups.splice(0).forEach(f => f())
    expect(decks[0].finalized).toBe(true)
    expect(decks[0].props.canvas?.isConnected).toBe(false)
  })
})
