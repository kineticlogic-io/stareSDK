// @vitest-environment jsdom
/**
 * ContextMenu tests.
 *
 * Tests use React 19 createRoot + act (matches the rest of the codebase's
 * component test convention — no @testing-library/react dependency, see
 * Toast.test.tsx).
 *
 * What is tested:
 *   (a) a mousedown target INSIDE the menu does not close it
 *   (b) a mousedown target on a plain outside element DOES close it
 *   (c) a mousedown target INSIDE an element carrying [data-portal-overlay]
 *       does not close it
 *   (d) a mousedown target that IS the [data-portal-overlay] element itself
 *       (not a descendant) also does not close it
 *   (e) Escape still closes the menu
 *   (f) the role="menu" container's inline zIndex is a number strictly < 5000
 */

import { createRoot } from 'react-dom/client'
import { act, useState } from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { ContextMenu, ContextMenuItem } from './ContextMenu.js'

function renderMenu(onClose: () => void) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <ContextMenu x={10} y={10} onClose={onClose} ariaLabel="Test menu">
        <button>Item one</button>
      </ContextMenu>,
    )
  })
  return {
    container,
    unmount: () => {
      act(() => { root.unmount() })
      container.remove()
    },
  }
}

function dispatchMouseDownOn(target: EventTarget) {
  const evt = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
  Object.defineProperty(evt, 'target', { value: target, enumerable: true })
  act(() => { document.dispatchEvent(evt) })
}

describe('ContextMenu', () => {
  let unmountFns: Array<() => void> = []

  afterEach(() => {
    unmountFns.forEach(fn => fn())
    unmountFns = []
    document.querySelectorAll('[data-portal-overlay]').forEach(el => el.remove())
    vi.clearAllMocks()
  })

  it('does not close when a mousedown target is inside the menu', () => {
    const onClose = vi.fn()
    const { container, unmount } = renderMenu(onClose)
    unmountFns.push(unmount)

    const menuItem = container.querySelector('button')!
    dispatchMouseDownOn(menuItem)

    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes when a mousedown target is a plain outside element', () => {
    const onClose = vi.fn()
    const { unmount } = renderMenu(onClose)
    unmountFns.push(unmount)

    const outside = document.createElement('div')
    document.body.appendChild(outside)
    dispatchMouseDownOn(outside)
    outside.remove()

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('does not close when a mousedown target is inside a [data-portal-overlay] element', () => {
    const onClose = vi.fn()
    const { unmount } = renderMenu(onClose)
    unmountFns.push(unmount)

    // Reproduce the real bug: a portaled ui/Modal confirm dialog opens as a
    // DIRECT result of a click that began inside the menu.
    const overlay = document.createElement('div')
    overlay.setAttribute('data-portal-overlay', '')
    const dialogButton = document.createElement('button')
    overlay.appendChild(dialogButton)
    document.body.appendChild(overlay)

    dispatchMouseDownOn(dialogButton)

    expect(onClose).not.toHaveBeenCalled()
  })

  it('does not close when the mousedown target IS the [data-portal-overlay] element itself', () => {
    const onClose = vi.fn()
    const { unmount } = renderMenu(onClose)
    unmountFns.push(unmount)

    const overlay = document.createElement('div')
    overlay.setAttribute('data-portal-overlay', '')
    document.body.appendChild(overlay)

    dispatchMouseDownOn(overlay)

    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes on Escape', () => {
    const onClose = vi.fn()
    const { unmount } = renderMenu(onClose)
    unmountFns.push(unmount)

    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('renders the role="menu" container at a zIndex strictly below ui/Modal (5000)', () => {
    const { container, unmount } = renderMenu(vi.fn())
    unmountFns.push(unmount)

    const menu = container.querySelector('[role="menu"]') as HTMLElement
    expect(menu).not.toBeNull()
    const zIndex = Number(menu.style.zIndex)
    expect(Number.isNaN(zIndex)).toBe(false)
    expect(zIndex).toBeLessThan(5000)
  })
})

describe('ContextMenu size', () => {
  function renderSized(size?: 'md' | 'sm') {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    act(() => {
      root.render(
        <ContextMenu x={10} y={10} onClose={() => {}} ariaLabel="Map" size={size}>
          <ContextMenuItem onClick={() => {}}>Copy coordinates</ContextMenuItem>
        </ContextMenu>,
      )
    })
    const menu = container.querySelector<HTMLElement>('[role="menu"]')!
    const item = container.querySelector<HTMLElement>('[role="menuitem"]')!
    return { menu, item, cleanup: () => { act(() => root.unmount()); container.remove() } }
  }

  it('defaults to the roomy menu', () => {
    const { menu, item, cleanup } = renderSized()
    expect(menu.style.minWidth).toBe('240px')
    expect(item.style.fontSize).toBe('12px')
    expect(item.style.minHeight).toBe('36px')
    cleanup()
  })

  it('sm is compact and as wide as its content', () => {
    const { menu, item, cleanup } = renderSized('sm')
    expect(menu.style.minWidth).toBe('max-content')
    expect(item.style.fontSize).toBe('10px')
    expect(item.style.padding).toBe('3px 10px')
    expect(item.style.minHeight).toBe('')
    expect(item.style.whiteSpace).toBe('nowrap')
    cleanup()
  })
})

// ---- keyboard: focus moves into the menu on open, arrow keys wrap over enabled items, Home/End,
// Enter/Space activate, Escape and Tab close, and focus returns to the opener — but not when an
// item moved focus elsewhere on purpose.

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: Array<() => void> = []
afterEach(() => {
  cleanups.splice(0).forEach((f) => f())
})

function setup(opts: { onA?: () => void; onC?: () => void; moveFocusOnC?: boolean } = {}) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const outside = document.createElement('input')
  document.body.appendChild(outside)
  function Host() {
    const [open, setOpen] = useState(false)
    return (
      <>
        <button data-testid="opener" onClick={() => setOpen(true)}>open</button>
        {open && (
          <ContextMenu x={10} y={10} onClose={() => setOpen(false)} ariaLabel="Row actions">
            <ContextMenuItem onClick={() => { opts.onA?.(); setOpen(false) }}>Alpha</ContextMenuItem>
            <ContextMenuItem onClick={() => {}} disabled>Bravo</ContextMenuItem>
            <ContextMenuItem
              onClick={() => {
                opts.onC?.()
                if (opts.moveFocusOnC) outside.focus()
                setOpen(false)
              }}
            >
              Charlie
            </ContextMenuItem>
          </ContextMenu>
        )}
      </>
    )
  }
  act(() => root.render(<Host />))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
    outside.remove()
  })
  const opener = container.querySelector('[data-testid="opener"]') as HTMLButtonElement
  const open = () => {
    opener.focus()
    act(() => opener.click())
  }
  const menu = () => document.querySelector<HTMLElement>('[role="menu"]')
  const key = (k: string, target: Element = document.activeElement ?? document.body) =>
    act(() => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
    })
  const label = () => (document.activeElement as HTMLElement | null)?.textContent
  return { opener, outside, open, menu, key, label }
}

describe('ContextMenu keyboard', () => {
  it('is a vertical menu that focuses its first enabled item on open', () => {
    const t = setup()
    t.open()
    expect(t.menu()?.getAttribute('aria-orientation')).toBe('vertical')
    expect(t.label()).toBe('Alpha')
  })

  it('arrow keys wrap over enabled items, skipping disabled ones; Home and End jump', () => {
    const t = setup()
    t.open()
    t.key('ArrowDown')
    expect(t.label()).toBe('Charlie')
    t.key('ArrowDown')
    expect(t.label()).toBe('Alpha')
    t.key('ArrowUp')
    expect(t.label()).toBe('Charlie')
    t.key('Home')
    expect(t.label()).toBe('Alpha')
    t.key('End')
    expect(t.label()).toBe('Charlie')
  })

  it('Enter and Space activate the focused item, which closes the menu and returns focus to the opener', () => {
    const onA = vi.fn()
    const onC = vi.fn()
    const t = setup({ onA, onC })
    t.open()
    t.key('Enter')
    expect(onA).toHaveBeenCalledTimes(1)
    expect(t.menu()).toBeNull()
    expect(document.activeElement).toBe(t.opener)
    t.open()
    t.key('End')
    t.key(' ')
    expect(onC).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(t.opener)
  })

  it('Escape and Tab close it and return focus to the opener', () => {
    const t = setup()
    t.open()
    t.key('Escape')
    expect(t.menu()).toBeNull()
    expect(document.activeElement).toBe(t.opener)
    t.open()
    t.key('Tab')
    expect(t.menu()).toBeNull()
    expect(document.activeElement).toBe(t.opener)
  })

  it('does not take focus back when an item moved it elsewhere on purpose', () => {
    const t = setup({ moveFocusOnC: true })
    t.open()
    t.key('End')
    t.key('Enter')
    expect(t.menu()).toBeNull()
    expect(document.activeElement).toBe(t.outside)
  })
})
