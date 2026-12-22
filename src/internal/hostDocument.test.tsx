// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act, useRef } from 'react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { HostDocumentContext } from './hostDocument.js'
import { Popover } from '../components/Popover.js'
import { Modal } from '../components/Modal.js'
import { ContextMenu, ContextMenuItem } from '../components/ContextMenu.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: Array<() => void> = []
afterEach(() => {
  cleanups.splice(0).reverse().forEach((f) => f())
})

/** Render `ui` into `host`, as a pane's tree sits in the document of the window it is in. */
function mount(ui: React.ReactNode, host: Document = document) {
  const container = host.createElement('div')
  host.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(ui))
  cleanups.push(() => { act(() => root.unmount()); container.remove() })
}

/** A second window's document, in its own realm, as a popped-out window's is. */
function foreignDocument(): Document {
  const frame = document.createElement('iframe')
  document.body.appendChild(frame)
  cleanups.push(() => frame.remove())
  return frame.contentDocument!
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
    mount(<HostDocumentContext.Provider value={doc}><AnchoredPopover onClose={onClose} /></HostDocumentContext.Provider>, doc)
    expect(doc.body.textContent).toContain('Popover body')
    expect(document.body.textContent).not.toContain('Popover body')
    pressEscape(document)
    expect(onClose).not.toHaveBeenCalled()
    pressEscape(doc)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('portals a dialog into the host document', () => {
    const doc = foreignDocument()
    mount(<HostDocumentContext.Provider value={doc}><Modal title="Details" onClose={() => {}}>Dialog body</Modal></HostDocumentContext.Provider>, doc)
    expect(doc.body.textContent).toContain('Dialog body')
    expect(document.body.textContent).not.toContain('Dialog body')
  })

  it('moves through a menu with the arrow keys in the host document', () => {
    const doc = foreignDocument()
    mount(
      <HostDocumentContext.Provider value={doc}>
        <ContextMenu x={10} y={10} onClose={() => {}} ariaLabel="Actions">
          <ContextMenuItem onClick={() => {}}>First</ContextMenuItem>
          <ContextMenuItem onClick={() => {}}>Second</ContextMenuItem>
          <ContextMenuItem onClick={() => {}}>Third</ContextMenuItem>
        </ContextMenu>
      </HostDocumentContext.Provider>,
      doc,
    )
    expect(doc.activeElement?.textContent).toBe('First')
    const arrowDown = () => act(() => { doc.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })) })
    arrowDown()
    arrowDown()
    expect(doc.activeElement?.textContent).toBe('Third')
  })

  it('closes the topmost dialog of the window that pressed Escape', () => {
    const doc = foreignDocument()
    const closePopout = vi.fn()
    const closeMain = vi.fn()
    mount(<HostDocumentContext.Provider value={doc}><Modal title="Pop-out" onClose={closePopout}>A</Modal></HostDocumentContext.Provider>, doc)
    mount(<Modal title="Main" onClose={closeMain}>B</Modal>)
    pressEscape(doc)
    expect(closePopout).toHaveBeenCalledTimes(1)
    expect(closeMain).not.toHaveBeenCalled()
  })

  it('keeps nested dialogs in order when their pane moves window', () => {
    const doc = foreignDocument()
    const closeParent = vi.fn()
    const closeChild = vi.fn()
    const nested = (host: Document | null) => (
      <HostDocumentContext.Provider value={host}>
        <Modal title="Editor" onClose={closeParent}><Modal title="Classify" onClose={closeChild}>Child</Modal></Modal>
      </HostDocumentContext.Provider>
    )
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    act(() => root.render(nested(doc)))
    cleanups.push(() => { act(() => root.unmount()); container.remove() })
    act(() => root.render(nested(null)))
    pressEscape(document)
    expect(closeChild).toHaveBeenCalledTimes(1)
    expect(closeParent).not.toHaveBeenCalled()
  })

  it('uses the page document with no provider', () => {
    mount(<AnchoredPopover onClose={() => {}} />)
    expect(document.body.textContent).toContain('Popover body')
  })
})
