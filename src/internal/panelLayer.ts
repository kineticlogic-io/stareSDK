/**
 * How dialogs and the panels that float over the page (popovers, flyouts, a colour picker) stack,
 * and which one Escape closes: always the topmost, one at a time.
 *
 * A panel stacks in the page's own tier or, opened from inside a `Modal`, just above it. Panels
 * hear Escape on the document and stop it there; a `Modal` hears it on the window, so a panel open
 * in a dialog closes first. A panel under a dialog it opened leaves Escape to the dialog.
 */
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { hostWindow, useHostDocument } from './hostDocument.js'

/** Open modals, oldest first, each with the document it shows in: every browser window's Escape
 *  closes its own. */
const openModals: object[] = []
const modalDocument = new WeakMap<object, Document>()

function topmostModal(doc: Document): object | null {
  return openModals.filter(m => modalDocument.get(m) === doc).at(-1) ?? null
}

/** The `Modal` the tree is in. React context reaches through portals, so a panel opened from a
 *  panel in a dialog is in the dialog too. */
export const ModalContext = createContext<object | null>(null)

/** Above `Modal` (5000), below `InfoTip` (5100) and the classification banner (9999). */
const ABOVE_MODAL_Z = 5050

/** The z-index for a panel whose tier in the page is `inPage`. */
export function usePanelZIndex(inPage: number): number {
  return useContext(ModalContext) ? ABOVE_MODAL_Z : inPage
}

/** Escape closes an open panel, unless a dialog has opened over it. */
export function usePanelEscape(open: boolean, onClose: () => void): void {
  const doc = useHostDocument()
  const modal = useContext(ModalContext)
  // The latest onClose, so the listener stays attached for the whole open period.
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose }, [onClose])
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || topmostModal(doc) !== modal) return
      e.stopPropagation()
      onCloseRef.current()
    }
    doc.addEventListener('keydown', onKeyDown)
    return () => doc.removeEventListener('keydown', onKeyDown)
  }, [open, doc, modal])
}

/** Registers an open modal and closes it on Escape while it is the topmost, unless something in it
 *  already used the key (`preventDefault`), as a keyboard reorder does to cancel. Returns the value
 *  for `ModalContext`. */
export function useModalEscape(onClose: () => void): object {
  const doc = useHostDocument()
  const [modal] = useState(() => ({}))
  useEffect(() => {
    openModals.push(modal)
    return () => {
      const i = openModals.lastIndexOf(modal)
      if (i >= 0) openModals.splice(i, 1)
    }
  }, [modal])
  // A pane moving window keeps its dialogs' order: only the document changes.
  useEffect(() => { modalDocument.set(modal, doc) }, [modal, doc])
  useEffect(() => {
    const win = hostWindow(doc)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && topmostModal(doc) === modal) onClose()
    }
    win.addEventListener('keydown', onKeyDown)
    return () => win.removeEventListener('keydown', onKeyDown)
  }, [onClose, modal, doc])
  return modal
}
