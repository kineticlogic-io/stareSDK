// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Modal, type ModalProps } from './Modal.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let unmount = () => {}
afterEach(() => unmount())

function render(props: Partial<ModalProps> = {}) {
  const onClose = vi.fn()
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  act(() => root.render(<Modal title="Edit" onClose={onClose} {...props}>Body</Modal>))
  unmount = () => {
    act(() => root.unmount())
    host.remove()
  }
  const backdrop = document.querySelector<HTMLElement>('[role="dialog"]')!
  const press = (from: Element, on: Element) => act(() => {
    from.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    on.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
  return { onClose, backdrop, dialog: document.querySelector('.ui-modal')!, press }
}

describe('Modal Escape', () => {
  it('closes on Escape, unless something in it already used the key', () => {
    const { onClose, dialog } = render()
    const escape = () => act(() => { dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })) })
    dialog.addEventListener('keydown', e => e.preventDefault(), { once: true })
    escape()
    expect(onClose).not.toHaveBeenCalled()
    escape()
    expect(onClose).toHaveBeenCalledOnce()
  })
})

describe('Modal backdrop', () => {
  it('closes on a click beside the dialog, but not on a drag that began inside it', () => {
    const { onClose, backdrop, dialog, press } = render()
    press(dialog, backdrop)
    expect(onClose).not.toHaveBeenCalled()
    press(backdrop, backdrop)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('stays open on a click beside it with closeOnBackdrop={false}, and still closes from its button', () => {
    const { onClose, backdrop } = render({ closeOnBackdrop: false })
    act(() => backdrop.click())
    expect(onClose).not.toHaveBeenCalled()
    act(() => document.querySelector<HTMLElement>('[aria-label="Close modal"]')!.click())
    expect(onClose).toHaveBeenCalledOnce()
  })
})
