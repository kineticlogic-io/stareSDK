// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act, useRef } from 'react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { HostDocumentContext } from './hostDocument.js'
import { Popover } from '../components/Popover.js'
import { Modal } from '../components/Modal.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: Array<() => void> = []
afterEach(() => {
  cleanups.splice(0).forEach((f) => f())
})

function mount(ui: React.ReactNode) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(ui))
  cleanups.push(() => { act(() => root.unmount()); container.remove() })
}

/** A second document, as a popped-out window's would be. */
function foreignDocument(): Document {
  return document.implementation.createHTMLDocument('popout')
}

function AnchoredPopover({ onClose }: { onClose: () => void }) {
  const anchor = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button ref={anchor}>Anchor</button>
      <Popover open onClose={onClose} anchorRef={anchor} ariaLabel="Options">Popover body</Popover>
    </>
  )
}

function pressEscape(target: Document) {
  act(() => { target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
}

describe('overlays in a host document', () => {
  it('portals a popover into the host document and closes on its Escape', () => {
    const doc = foreignDocument()
    const onClose = vi.fn()
    mount(<HostDocumentContext.Provider value={doc}><AnchoredPopover onClose={onClose} /></HostDocumentContext.Provider>)
    expect(doc.body.textContent).toContain('Popover body')
    expect(document.body.textContent).not.toContain('Popover body')
    pressEscape(document)
    expect(onClose).not.toHaveBeenCalled()
    pressEscape(doc)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('portals a dialog into the host document', () => {
    const doc = foreignDocument()
    mount(<HostDocumentContext.Provider value={doc}><Modal title="Details" onClose={() => {}}>Dialog body</Modal></HostDocumentContext.Provider>)
    expect(doc.body.textContent).toContain('Dialog body')
    expect(document.body.textContent).not.toContain('Dialog body')
  })

  it('uses the page document with no provider', () => {
    mount(<AnchoredPopover onClose={() => {}} />)
    expect(document.body.textContent).toContain('Popover body')
  })
})
