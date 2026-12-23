// @vitest-environment jsdom
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { keepSizesOnChange, startingSize, type ApiDeps } from './WindowLayout.helpers.js'
import { WindowLayout, type SavedWindowLayout, type WindowKind, type WindowLayoutApi, type WindowLayoutProps } from './WindowLayout.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver
})

const seen: Record<string, { visible: boolean; poppedOut: boolean }> = {}
const pane = (id: string, title: string): WindowKind => ({
  id, title, icon: <svg />, role: 'pane',
  render: ctx => { seen[ctx.windowId] = { visible: ctx.visible, poppedOut: ctx.poppedOut }; return <p>{title} body</p> },
})
const KINDS: WindowKind[] = [
  { id: 'map', title: 'Map', icon: <svg />, role: 'map', render: ctx => { seen[ctx.windowId] = { visible: ctx.visible, poppedOut: ctx.poppedOut }; return <p>map</p> } },
  pane('log', 'Log'),
  pane('alerts', 'Alerts'),
  { ...pane('table', 'Table'), instances: true },
]
const LABELS = { popOut: 'Pop out to a new window', returnToMain: 'Return to the main window', close: 'Close' }

let root: Root | null = null
let container: HTMLDivElement

function mount(over: Partial<WindowLayoutProps> = {}) {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  let api: WindowLayoutApi | null = null
  const props: WindowLayoutProps = {
    kinds: KINDS, mainWindowId: 'map:1', saved: null, maxMaps: 1, popoutUrl: '/popout.html', labels: LABELS,
    defaultLayout: a => { a.open('map'); a.open('log', { beside: 'map:1', side: 'right' }) },
    onLayoutChange: vi.fn(), onPopoutBlocked: vi.fn(),
    onReady: a => { api = a },
    ...over,
  }
  act(() => root?.render(<WindowLayout {...props} />))
  if (!api) throw new Error('onReady did not run')
  return { api: api as WindowLayoutApi, props }
}

const byLabel = (label: string) => container.querySelectorAll(`[aria-label="${label}"]`)

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container.remove()
  vi.restoreAllMocks()
})

describe('opening windows', () => {
  it('builds the default layout and renders each window', () => {
    const { api } = mount()
    expect(api.isOpen('map')).toBe(true)
    expect(api.isOpen('log')).toBe(true)
    expect(container.textContent).toContain('Log body')
  })

  it('focuses an open pane instead of opening a second copy', () => {
    const { api } = mount()
    act(() => { api.open('alerts', { stackWith: 'log' }) })
    act(() => { expect(api.open('log')).toBe(true) })
    expect(seen.log.visible).toBe(true)
    expect(byLabel('Close')).toHaveLength(2)
  })

  it('opens one window per instance of a kind with instances, and focuses an open one', () => {
    const { api } = mount()
    act(() => { expect(api.open('table')).toBe(false) })
    act(() => { api.open('table', { stackWith: 'log' }, { key: 'roads', title: 'Roads' }) })
    act(() => { api.open('table', { stackWith: 'log' }, { key: 'ports', title: 'Ports' }) })
    expect(container.textContent).toContain('Roads')
    expect(container.textContent).toContain('Ports')
    act(() => { api.open('table', undefined, { key: 'roads', title: 'Roads' }) })
    expect(seen['table:roads'].visible).toBe(true)
    expect(seen['table:ports'].visible).toBe(false)
    expect(api.windowIds('table').sort()).toEqual(['table:ports', 'table:roads'])
    expect(api.isPoppedOut('table:roads')).toBe(false)
    act(() => api.close('table:roads'))
    expect(api.windowIds('table')).toEqual(['table:ports'])
  })

  it('keeps a map kind with instances within the map limit', () => {
    const { api } = mount({ kinds: [...KINDS.filter(k => k.id !== 'map'), { ...KINDS[0], instances: true }], defaultLayout: a => { a.open('map', undefined, { key: '1', title: 'Map 1' }) } })
    act(() => { expect(api.open('map', undefined, { key: '2', title: 'Map 2' })).toBe(false) })
    expect(api.mapCount()).toBe(1)
  })

  it("titles a tab from its kind's titleOf, so a renamed subject renames it", () => {
    let name = 'Roads'
    const kinds = KINDS.map(k => (k.id === 'table' ? { ...k, titleOf: () => name } : k))
    const { api, props } = mount({ kinds })
    act(() => { api.open('table', { stackWith: 'log' }, { key: 'roads', title: 'Roads' }) })
    name = 'Main roads'
    act(() => root?.render(<WindowLayout {...props} kinds={[...kinds]} />))
    expect(container.textContent).toContain('Main roads')
  })

  it("sizes a window by px along its split, or by a percentage of the layout's width beside", () => {
    expect(startingSize(200, 'below', 1000)).toEqual({ initialHeight: 200 })
    expect(startingSize('20%', 'left', 1600)).toEqual({ initialWidth: 320 })
    expect(startingSize('20%', 'below', 1600)).toEqual({})
    expect(startingSize('20%', 'within', 1600)).toEqual({})
  })

  it("gives a closed window's space to the main window, keeping every other window's size", () => {
    type Mutation = { kind: string }
    const will: ((e: Mutation) => void)[] = []
    const did: ((e: Mutation) => void)[] = []
    const group = (id: string, width: number) => {
      const g = { id, api: { location: { type: 'grid' }, width, height: 600, setSize: vi.fn((s: { width: number }) => { g.api.width = s.width }) } }
      return g
    }
    const main = group('g-main', 600)
    const layers = group('g-layers', 200)
    const assistant = group('g-assistant', 200)
    let groups = [layers, main, assistant]
    const raw = {
      onWillMutateLayout: (f: (e: Mutation) => void) => { will.push(f) },
      onDidMutateLayout: (f: (e: Mutation) => void) => { did.push(f) },
      getPanel: (id: string) => id === 'map:1' ? { group: main } : undefined,
      get groups() { return groups },
    }
    keepSizesOnChange({ raw, current: () => ({ mainWindowId: 'map:1' }) } as unknown as ApiDeps)
    will.forEach(f => f({ kind: 'remove' }))
    groups = [main, assistant]
    assistant.api.width = 500
    main.api.width = 500
    did.forEach(f => f({ kind: 'remove' }))
    expect(assistant.api.setSize).toHaveBeenLastCalledWith({ width: 200, height: 600 })
    expect(main.api.setSize).not.toHaveBeenCalled()
    will.forEach(f => f({ kind: 'move' }))
    did.forEach(f => f({ kind: 'move' }))
    expect(assistant.api.setSize).toHaveBeenCalledTimes(2)
  })

  it('takes a new window\'s space from the main window, keeping every other window\'s size', () => {
    type Mutation = { kind: string }
    const will: ((e: Mutation) => void)[] = []
    const did: ((e: Mutation) => void)[] = []
    const group = (id: string, width: number) => {
      const g = { id, api: { location: { type: 'grid' }, width, height: 600, setSize: vi.fn((s: { width: number }) => { g.api.width = s.width }) } }
      return g
    }
    const main = group('g-main', 800)
    const layers = group('g-layers', 200)
    const imagery = group('g-imagery', 320)
    let groups = [layers, main]
    const raw = {
      onWillMutateLayout: (f: (e: Mutation) => void) => { will.push(f) },
      onDidMutateLayout: (f: (e: Mutation) => void) => { did.push(f) },
      getPanel: (id: string) => id === 'map:1' ? { group: main } : undefined,
      get groups() { return groups },
    }
    keepSizesOnChange({ raw, current: () => ({ mainWindowId: 'map:1' }) } as unknown as ApiDeps)
    will.forEach(f => f({ kind: 'add' }))
    groups = [layers, main, imagery]
    layers.api.width = 333
    did.forEach(f => f({ kind: 'add' }))
    expect(layers.api.setSize).toHaveBeenLastCalledWith({ width: 200, height: 600 })
    expect(imagery.api.setSize).toHaveBeenLastCalledWith({ width: 320, height: 600 })
    expect(main.api.setSize).not.toHaveBeenCalled()
  })

  it('opens a window along an edge of the whole layout', () => {
    const { api } = mount({ maxMaps: 2 })
    act(() => { api.open('map', { beside: 'map:1', side: 'right' }) })
    act(() => { expect(api.open('alerts', { edge: 'below' })).toBe(true) })
    expect(api.isOpen('alerts')).toBe(true)
    const tabStrips = container.querySelectorAll('.dv-tabs-and-actions-container')
    expect(tabStrips).toHaveLength(4)
  })

  it('stops at the map limit and reuses the lowest free map number', () => {
    const { api } = mount({ maxMaps: 2 })
    act(() => { expect(api.open('map', { beside: 'map:1', side: 'below' })).toBe(true) })
    act(() => { expect(api.open('map')).toBe(false) })
    expect(api.mapCount()).toBe(2)
    act(() => api.close('map:2'))
    act(() => { api.open('map') })
    expect(container.textContent).toContain('Map 2')
  })

  it('reads the map limit at each call, so a later limit applies', () => {
    const { api, props } = mount()
    act(() => { expect(api.open('map')).toBe(false) })
    act(() => root?.render(<WindowLayout {...props} maxMaps={2} />))
    act(() => { expect(api.open('map')).toBe(true) })
  })

  it('puts a window beside the main window when its place names a closed window', () => {
    const { api } = mount()
    act(() => api.close('log'))
    act(() => { expect(api.open('alerts', { stackWith: 'log' })).toBe(true) })
    expect(api.isOpen('alerts')).toBe(true)
  })

  it('never stacks a window onto a main window with no tab strip', () => {
    const { api } = mount({ hideMainHeader: true })
    act(() => { api.open('alerts', { stackWith: 'map:1' }) })
    act(() => { api.open('map') })
    expect(seen['map:1'].visible).toBe(true)
    expect(seen.alerts.visible).toBe(true)
  })
})

describe('the main window', () => {
  it('shows its tab without a close button', () => {
    mount()
    const tabs = [...container.querySelectorAll('.ui-windows__tab')].map(t => t.textContent)
    expect(tabs).toEqual(['Map 1', 'Log'])
    expect(byLabel('Close')).toHaveLength(1)
  })

  it('keeps a window open when its kind refuses the tab close', () => {
    let allow = false
    const onCloseRequest = vi.fn(() => allow)
    const kinds = [...KINDS.slice(0, 1), { ...pane('log', 'Log'), onCloseRequest }]
    const { api } = mount({ kinds })
    const close = byLabel('Close')[0] as HTMLButtonElement
    act(() => close.click())
    expect(onCloseRequest).toHaveBeenCalledWith('log')
    expect(api.isOpen('log')).toBe(true)
    allow = true
    act(() => close.click())
    expect(api.isOpen('log')).toBe(false)
  })

  it('ignores close on the main window', () => {
    const { api } = mount()
    act(() => api.close('map:1'))
    expect(api.isOpen('map')).toBe(true)
  })

  it('never offers close, and hides its tab strip with hideMainHeader', () => {
    mount({ hideMainHeader: true })
    expect(byLabel('Close')).toHaveLength(1)
    const mapGroup = [...container.querySelectorAll('.dv-groupview')].find(g => g.textContent?.includes('map'))
    const strip = mapGroup?.querySelector('.dv-tabs-and-actions-container') as HTMLElement | null
    expect(strip?.style.display).toBe('none')
  })
})

describe('hidden tabs', () => {
  it('tells a window behind another tab that it is not visible', () => {
    const { api } = mount()
    act(() => { api.open('alerts', { stackWith: 'log' }) })
    expect(seen.alerts.visible).toBe(true)
    act(() => { api.open('log') })
    expect(seen.log.visible).toBe(true)
    expect(seen.alerts.visible).toBe(false)
  })
})

describe('pop-out', () => {
  it('offers pop-out on a pane group only, never on a map', () => {
    mount()
    expect(byLabel('Pop out to a new window')).toHaveLength(1)
  })

  it('marks a popped-out window with the classification banner', async () => {
    const frame = document.createElement('iframe')
    document.body.appendChild(frame)
    const popout = frame.contentWindow!
    vi.spyOn(window, 'open').mockImplementation(() => {
      setTimeout(() => popout.dispatchEvent(new Event('load')), 0)
      return popout
    })
    const { api } = mount({ marking: { enabled: true, text: 'SECRET', background: 'red', color: 'white' } })
    expect(container.textContent).not.toContain('SECRET')
    await act(async () => {
      api.popOut('log')
      await new Promise(r => setTimeout(r, 50))
    })
    expect(seen['log']?.poppedOut).toBe(true)
    expect(api.isPoppedOut('log')).toBe(true)
    expect(popout.document.body.textContent?.match(/SECRET/g)).toHaveLength(2)
    expect(popout.document.documentElement.classList.contains('ui-windows-popout--marked')).toBe(true)
    act(() => root?.unmount())
    root = null
    frame.remove()
  })

  it('reports a blocked window through onPopoutBlocked', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const { api, props } = mount()
    await act(async () => { api.popOut('log') })
    expect(open).toHaveBeenCalledWith('/popout.html', expect.any(String), expect.any(String))
    expect(props.onPopoutBlocked).toHaveBeenCalledOnce()
  })

  it('never pops out a map window', () => {
    const open = vi.spyOn(window, 'open')
    const { api } = mount()
    act(() => api.popOut('map:1'))
    expect(open).not.toHaveBeenCalled()
  })
})

describe('persistence', () => {
  it('reports layout changes and restores a saved layout', async () => {
    let saved: SavedWindowLayout | null = null
    const first = mount({ onLayoutChange: l => { saved = l } })
    await act(async () => {
      first.api.open('alerts', { beside: 'log', side: 'below' })
      await new Promise(r => setTimeout(r, 50))
    })
    expect(saved).not.toBeNull()
    act(() => root?.unmount())
    container.remove()
    const second = mount({ saved, defaultLayout: vi.fn() })
    expect(second.props.defaultLayout).not.toHaveBeenCalled()
    expect(second.api.isOpen('alerts')).toBe(true)
    expect(second.api.isOpen('log')).toBe(true)
  })

  /** A layout saved after opening Alerts below the Log. */
  async function savedLayout(): Promise<SavedWindowLayout> {
    let saved: SavedWindowLayout | null = null
    const first = mount({ maxMaps: 2, onLayoutChange: l => { saved = l } })
    await act(async () => {
      first.api.open('alerts', { beside: 'log', side: 'below' })
      first.api.open('map', { beside: 'map:1', side: 'below' })
      await new Promise(r => setTimeout(r, 50))
    })
    act(() => root?.unmount())
    container.remove()
    if (!saved) throw new Error('no layout was reported')
    return saved
  }

  it('builds the default layout when the saved one cannot be read or lacks the main window', async () => {
    const saved = await savedLayout()
    for (const bad of [{ ...saved, grid: null } as unknown as SavedWindowLayout, { ...saved, panels: { other: { id: 'other', contentComponent: 'window', title: 'Other' } } } as unknown as SavedWindowLayout]) {
      const again = mount({ saved: bad, maxMaps: 2 })
      expect(again.api.isOpen('map')).toBe(true)
      expect(again.api.isOpen('log')).toBe(true)
      expect(again.api.isOpen('alerts')).toBe(false)
      act(() => root?.unmount())
      container.remove()
    }
  })

  it('restores popped-out windows docked', async () => {
    let saved: SavedWindowLayout | null = null
    const first = mount({ onLayoutChange: l => { saved = l } })
    await act(async () => {
      first.api.close('log')
      await new Promise(r => setTimeout(r, 50))
    })
    act(() => root?.unmount())
    container.remove()
    if (!saved) throw new Error('no layout was reported')
    const base: SavedWindowLayout = saved
    const popped = {
      ...base,
      panels: { ...base.panels, alerts: { id: 'alerts', contentComponent: 'window', title: 'Alerts' } },
      popoutGroups: [{ data: { id: '99', views: ['alerts'], activeView: 'alerts' }, position: null }],
    } as unknown as SavedWindowLayout
    const open = vi.spyOn(window, 'open')
    const { api } = mount({ saved: popped })
    expect(open).not.toHaveBeenCalled()
    expect(api.isOpen('alerts')).toBe(true)
    expect(api.isOpen('log')).toBe(false)
    expect(container.textContent).toContain('Alerts body')
  })

  it('moves windows stacked with the main window beside it when its tab strip is hidden', async () => {
    let saved: SavedWindowLayout | null = null
    const first = mount({ onLayoutChange: l => { saved = l } })
    await act(async () => {
      first.api.open('alerts', { stackWith: 'map:1' })
      await new Promise(r => setTimeout(r, 50))
    })
    act(() => root?.unmount())
    container.remove()
    mount({ saved, hideMainHeader: true })
    expect(seen['map:1'].visible).toBe(true)
    expect(seen.alerts.visible).toBe(true)
  })

  it('closes map windows past the map limit on restore', async () => {
    const saved = await savedLayout()
    const { api } = mount({ saved, maxMaps: 1 })
    expect(api.mapCount()).toBe(1)
    expect(api.isOpen('alerts')).toBe(true)
  })
})
