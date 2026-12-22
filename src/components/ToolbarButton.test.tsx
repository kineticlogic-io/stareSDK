// @vitest-environment jsdom
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toolbar, ToolbarButton, ToolbarChip } from './ToolbarButton.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root
beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const button = (name: string) => container.querySelector(`button[aria-label="${name}"]`) as HTMLButtonElement

describe('ToolbarButton states', () => {
  it('is a toggle whose pressed state is the highlight lift', () => {
    const onClick = vi.fn()
    act(() => root.render(<ToolbarButton size="row" icon={<svg />} label="Map Layers" pressed onClick={onClick} />))
    const b = button('Map Layers')
    expect(b.getAttribute('aria-pressed')).toBe('true')
    expect(b.style.background).toBe('var(--highlight-bg)')
    expect(b.style.color).toBe('var(--highlight-fg)')
    expect(b.style.border).toBe('1px solid var(--color-glass-border)')
    act(() => b.click())
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('rests as a ghost in a row and on the glass surface in a header', () => {
    act(() => root.render(<><ToolbarButton size="row" icon={<svg />} label="Row" onClick={vi.fn()} /><ToolbarButton size="header" icon={<svg />} label="Header" onClick={vi.fn()} /></>))
    expect(button('Row').style.background).toBe('transparent')
    expect(button('Row').style.height).toBe('24px')
    expect(button('Header').style.background).toBe('var(--color-glass-bg)')
    expect(button('Header').style.height).toBe('34px')
  })

  it('names the popover it opens and lifts while it is open', () => {
    act(() => root.render(<ToolbarButton size="row" icon={<svg />} label="Tools" menu={{ haspopup: 'menu', open: true }} onClick={vi.fn()} />))
    const b = button('Tools')
    expect(b.getAttribute('aria-haspopup')).toBe('menu')
    expect(b.getAttribute('aria-expanded')).toBe('true')
    expect(b.hasAttribute('aria-pressed')).toBe(false)
    expect(b.style.background).toBe('var(--highlight-bg)')
  })

  it('keeps its label as the name of an icon-only button', () => {
    act(() => root.render(<ToolbarButton size="header" iconOnly icon={<svg />} label="Apps" onClick={vi.fn()} />))
    expect(button('Apps').textContent).toBe('')
    expect(button('Apps').title).toBe('Apps')
  })

  it('does not act while disabled, and says why in its tooltip', () => {
    const onClick = vi.fn()
    act(() => root.render(<ToolbarButton size="row" icon={<svg />} label="New map" title="Four maps are open" disabled onClick={onClick} />))
    act(() => button('New map').click())
    expect(onClick).not.toHaveBeenCalled()
    expect(button('New map').title).toBe('Four maps are open')
  })
})

describe('ToolbarChip', () => {
  it('closes through its own named button', () => {
    const onClose = vi.fn()
    act(() => root.render(<ToolbarChip icon={<svg />} label="Measure" onClose={onClose} />))
    act(() => button('Close Measure').click())
    expect(onClose).toHaveBeenCalledOnce()
  })
})

describe('Toolbar', () => {
  it('is a named toolbar with leading and trailing groups', () => {
    act(() => root.render(<Toolbar aria-label="Workspace tools" start={<span>a</span>} end={<span>b</span>} />))
    const bar = container.querySelector('[role="toolbar"]') as HTMLElement
    expect(bar.getAttribute('aria-label')).toBe('Workspace tools')
    expect(bar.children).toHaveLength(2)
  })
})
