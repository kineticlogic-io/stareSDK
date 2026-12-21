// @vitest-environment jsdom
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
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

  it('stops at the map limit and reuses the lowest free map number', () => {
    const { api } = mount({ maxMaps: 2 })
    act(() => { expect(api.open('map', { beside: 'map:1', side: 'below' })).toBe(true) })
    act(() => { expect(api.open('map')).toBe(false) })
    expect(api.mapCount()).toBe(2)
    act(() => api.close('map:2'))
    act(() => { api.open('map') })
    expect(container.textContent).toContain('Map 2')
  })
})

describe('the main window', () => {
  it('shows its tab without a close button', () => {
    mount()
    const tabs = [...container.querySelectorAll('.ui-windows__tab')].map(t => t.textContent)
    expect(tabs).toEqual(['Map 1', 'Log'])
    expect(byLabel('Close')).toHaveLength(1)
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
})
