// @vitest-environment jsdom
/** Panels opened inside a `Modal`: above it, and first to hear Escape. */
import { createRoot } from 'react-dom/client'
import { act, useRef, useState, type ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { ColorPicker } from '../components/ColorPicker.js'
import { Flyout } from '../components/Flyout.js'
import { Modal } from '../components/Modal.js'
import { Popover } from '../components/Popover.js'
import { Select } from '../components/Select.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function Panel({ kind }: { kind: 'Flyout' | 'Popover' }) {
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <>
      <button ref={ref} type="button" aria-label="Open" onClick={() => setOpen(true)} />
      {kind === 'Flyout'
        ? <Flyout open={open} onClose={close} anchorRef={ref} items={[{ id: 'a', label: 'target' }]} onSelect={close} ariaLabel="Items" />
        : <Popover open={open} onClose={close} anchorRef={ref} ariaLabel="Items">target</Popover>}
    </>
  )
}

let unmount = () => {}
afterEach(() => unmount())
function render(node: ReactNode) {
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  act(() => root.render(node))
  unmount = () => {
    act(() => root.unmount())
    host.remove()
  }
}

/** The fixed panel holding the text, or undefined while it is closed. */
const panelWith = (text: string) => [...document.querySelectorAll<HTMLElement>('body > div')].find(el => el.style.zIndex && !el.querySelector('.ui-modal') && el.textContent.includes(text))

it.each([
  ['Flyout', <Panel key="f" kind="Flyout" />, 'target', '4900'],
  ['Popover', <Panel key="p" kind="Popover" />, 'target', '4500'],
  ['ColorPicker', <ColorPicker key="c" value="#0faf73" onChange={() => {}} aria-label="Open" />, 'Swatches', '4500'],
])('%s keeps its tier in the page and rises above a Modal it opens in', (_name, panel, text, inPage) => {
  const open = () => act(() => document.querySelector<HTMLElement>('[aria-label="Open"]')!.click())
  render(panel)
  open()
  expect(panelWith(text)!.style.zIndex).toBe(inPage)
  unmount()

  const onClose = vi.fn()
  render(<Modal title="Edit" onClose={onClose}>{panel}</Modal>)
  open()
  expect(Number(panelWith(text)!.style.zIndex)).toBeGreaterThan(5000)
  const escape = () => act(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  escape()
  expect(panelWith(text)).toBeUndefined()
  expect(onClose).not.toHaveBeenCalled()
  escape()
  expect(onClose).toHaveBeenCalledOnce()
})

it('Escape in a searchable Select closes its list and leaves the dialog open', () => {
  const onClose = vi.fn()
  render(<Modal title="Edit" onClose={onClose}><Select searchable ariaLabel="Layer" options={[{ value: 'a', label: 'Alpha' }]} value={null} onChange={() => {}} /></Modal>)
  const input = document.querySelector<HTMLInputElement>('[aria-label="Layer"]')!
  act(() => input.focus())
  expect(document.querySelector('[role="listbox"]')).not.toBeNull()
  const escape = () => act(() => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  escape()
  expect(document.querySelector('[role="listbox"]')).toBeNull()
  expect(onClose).not.toHaveBeenCalled()
  escape()
  expect(onClose).toHaveBeenCalledOnce()
})

it('a dialog opened from a panel closes before the panel does', () => {
  const closePanel = vi.fn()
  const closeModal = vi.fn()
  render(<Popover open onClose={closePanel} point={{ x: 0, y: 0 }} ariaLabel="Menu"><Modal title="Confirm" onClose={closeModal}>Sure?</Modal></Popover>)
  act(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  expect(closeModal).toHaveBeenCalledOnce()
  expect(closePanel).not.toHaveBeenCalled()
})
