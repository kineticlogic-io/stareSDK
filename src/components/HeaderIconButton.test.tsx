// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { HeaderIconButton } from './HeaderIconButton.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('HeaderIconButton', () => {
  it('names its popover and reports whether it is open', () => {
    const container = document.createElement('div')
    const root = createRoot(container)
    const onClick = vi.fn()
    act(() => root.render(<HeaderIconButton label="Notifications" open haspopup="dialog" onClick={onClick}>N</HeaderIconButton>))
    const button = container.querySelector('button') as HTMLButtonElement
    expect(button.getAttribute('aria-label')).toBe('Notifications')
    expect(button.getAttribute('aria-haspopup')).toBe('dialog')
    expect(button.getAttribute('aria-expanded')).toBe('true')
    act(() => button.click())
    expect(onClick).toHaveBeenCalledOnce()
    act(() => root.unmount())
  })

  it('shows open as the opaque highlight lift, with no accent outline', () => {
    const container = document.createElement('div')
    const root = createRoot(container)
    act(() => root.render(<HeaderIconButton label="Notifications" open haspopup="dialog" onClick={() => {}}>N</HeaderIconButton>))
    const button = container.querySelector('button') as HTMLButtonElement
    expect(button.style.background).toBe('var(--highlight-bg)')
    expect(button.style.color).toBe('var(--highlight-fg)')
    expect(button.style.border).toBe('1px solid var(--color-glass-border)')
    act(() => root.unmount())
  })
})
