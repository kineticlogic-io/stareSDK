/**
 * The document an overlay renders into and listens on. It is the page's own, except inside a
 * `WindowLayout` window that has popped out to a second browser window: there it is that window's
 * document, so a popover, menu or dialog opened from the window appears beside it and closes on
 * its Escape and outside presses.
 */
import { createContext, useContext, useState } from 'react'

export const HostDocumentContext = createContext<Document | null>(null)

/** The document overlays opened from here belong in. Read through `globalThis` so a server
 *  render, which has no document, gets undefined here rather than a ReferenceError. */
export function useHostDocument(): Document {
  return useContext(HostDocumentContext) ?? globalThis.document
}

/** The window that shows `doc`, for its viewport size and its scroll and resize events. */
export function hostWindow(doc: Document): Window {
  return (doc as Document | undefined)?.defaultView ?? globalThis.window
}

/** True on the render where `win` differs from the last render's: the overlay moved to another
 *  browser window, so a position or size measured against the old one is re-fitted. */
export function useWindowChanged(win: Window): boolean {
  const [last, setLast] = useState(win)
  if (last === win) return false
  setLast(win)
  return true
}

/** Whether `target` sits in a portaled overlay (a dialog's backdrop, a menu). Checks node type, not
 *  `instanceof`, because a popped-out window's nodes belong to that window's realm. */
export function inPortalOverlay(target: EventTarget | null): boolean {
  const node = target as Node | null
  if (!node?.nodeType) return false
  const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement
  return el?.closest('[data-portal-overlay]') != null
}
