// @vitest-environment jsdom
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SelectionBar, type SelectionBarProps } from './SelectionBar.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root
let resize: (width: number) => void
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: (entries: Array<{ contentRect: { width: number } }>) => void) { resize = width => callback([{ contentRect: { width } }]) }
    observe() {}
    disconnect() {}
  })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
})

const button = (name: string) => container.querySelector(`button[aria-label="${name}"]`) as HTMLButtonElement
const render = (props: Partial<SelectionBarProps> = {}) => act(() => root.render(<SelectionBar count={1234} actions={[]} onClear={vi.fn()} {...props} />))
const GROUPS = [{ id: 'ships', label: 'Ships', count: 1200 }, { id: 'ports', label: 'Ports', count: 34 }]

describe('SelectionBar', () => {
  it('says how many are selected, runs the actions and clears', () => {
    const run = vi.fn()
    const onClear = vi.fn()
    render({ actions: [{ id: 'zoom', label: 'Zoom to', icon: <svg />, run }], onClear })
    expect(container.querySelector('[aria-live]')?.textContent).toBe('1,234 selected')
    expect(button('Zoom to').textContent).toBe('Zoom to')
    act(() => button('Zoom to').click())
    act(() => button('Clear selection').click())
    expect(run).toHaveBeenCalledOnce()
    expect(onClear).toHaveBeenCalledOnce()
  })

  it('says why an action cannot run', () => {
    const run = vi.fn()
    render({ actions: [{ id: 'link', label: 'Link', icon: <svg />, run, disabled: 'Select two entities' }] })
    act(() => button('Link').click())
    expect(button('Link').title).toBe('Select two entities')
    expect(run).not.toHaveBeenCalled()
  })

  it('shows icons only over a narrow view, still named', () => {
    render({ actions: [{ id: 'zoom', label: 'Zoom to', icon: <svg />, run: vi.fn() }], iconsOnlyBelow: 500 })
    act(() => resize(499))
    expect(button('Zoom to').textContent).toBe('')
    act(() => resize(500))
    expect(button('Zoom to').textContent).toBe('Zoom to')
  })

  it('opens what the count is made of, to keep one part', () => {
    const onKeepGroup = vi.fn()
    render({ groups: GROUPS, onKeepGroup })
    act(() => button('1,234 selected').click())
    const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')]
    expect(options.map(o => o.textContent)).toEqual(['Ships1,200', 'Ports34'])
    act(() => options[1].click())
    expect(onKeepGroup).toHaveBeenCalledWith('ports')
    expect(document.querySelector('[role="listbox"]')).toBeNull()
  })

  it('has nothing to open for one group', () => {
    render({ groups: GROUPS.slice(0, 1), onKeepGroup: vi.fn() })
    expect(button('1,234 selected')).toBeNull()
  })
})
