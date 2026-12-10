// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act, useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { KebabMenu } from './KebabMenu.js'
import { PopoverMenuButton } from './PopoverMenuButton.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function render(ui: ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(ui))
  return { container, unmount: () => { act(() => root.unmount()); container.remove() } }
}

const trigger = () => document.querySelector('[aria-label="Row options"]') as HTMLButtonElement
const menu = () => document.querySelector('[role="menu"]')

describe('KebabMenu', () => {
  const cleanups: Array<() => void> = []
  afterEach(() => cleanups.splice(0).forEach((fn) => fn()))

  describe('opening and choosing', () => {
    it('opens on the button, runs the chosen item and closes', () => {
      const onDelete = vi.fn()
      const { unmount } = render(
        <KebabMenu label="Row options" menuLabel="Row menu">
          {(close) => <PopoverMenuButton role="menuitem" onClick={() => { close(); onDelete() }}>Delete</PopoverMenuButton>}
        </KebabMenu>,
      )
      cleanups.push(unmount)
      expect(menu()).toBeNull()
      act(() => trigger().click())
      expect(menu()?.getAttribute('aria-label')).toBe('Row menu')
      expect(trigger().getAttribute('aria-expanded')).toBe('true')
      act(() => (document.querySelector('[role="menuitem"]') as HTMLButtonElement).click())
      expect(onDelete).toHaveBeenCalledOnce()
      expect(menu()).toBeNull()
    })

    it('keeps the click from reaching the row it sits in', () => {
      const onRow = vi.fn()
      const { unmount } = render(
        <div onClick={onRow}>
          <KebabMenu label="Row options" menuLabel="Row menu">{() => null}</KebabMenu>
        </div>,
      )
      cleanups.push(unmount)
      act(() => trigger().click())
      expect(onRow).not.toHaveBeenCalled()
    })
  })

  describe('items', () => {
    it('lists only the allowed actions and renders nothing when none is allowed', () => {
      const onEdit = vi.fn()
      const { unmount, container } = render(
        <KebabMenu label="Row options" menuLabel="Row menu" items={[
          { label: 'Edit', onSelect: onEdit },
          { label: 'Delete', onSelect: vi.fn(), allowed: false },
        ]} />,
      )
      cleanups.push(unmount)
      act(() => trigger().click())
      const labels = Array.from(document.querySelectorAll('[role="menuitem"]')).map((b) => b.textContent)
      expect(labels).toEqual(['Edit'])
      act(() => (document.querySelector('[role="menuitem"]') as HTMLButtonElement).click())
      expect(onEdit).toHaveBeenCalledOnce()
      const none = render(<KebabMenu label="Other" menuLabel="Other menu" items={[{ label: 'Delete', onSelect: vi.fn(), allowed: false }]} />)
      cleanups.push(none.unmount)
      expect(none.container.innerHTML).toBe('')
      expect(container.querySelector('button')).not.toBeNull()
    })
  })

  describe('controlled', () => {
    it('follows the caller open state and reports changes', () => {
      const changes: boolean[] = []
      function Host() {
        const [open, setOpen] = useState(false)
        return (
          <KebabMenu label="Row options" menuLabel="Row menu" open={open} onOpenChange={(o) => { changes.push(o); setOpen(o) }}>
            {() => <span>items</span>}
          </KebabMenu>
        )
      }
      const { unmount } = render(<Host />)
      cleanups.push(unmount)
      act(() => trigger().click())
      expect(menu()?.textContent).toBe('items')
      expect(changes).toEqual([true])
    })
  })
})
