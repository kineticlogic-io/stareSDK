/**
 * The document an overlay renders into and listens on. It is the page's own, except inside a
 * `WindowLayout` window that has popped out to a second browser window: there it is that window's
 * document, so a popover, menu or dialog opened from the window appears beside it and closes on
 * its Escape and outside presses.
 */
import { createContext, useContext } from 'react'

export const HostDocumentContext = createContext<Document | null>(null)

/** The document overlays opened from here belong in. */
export function useHostDocument(): Document {
  return useContext(HostDocumentContext) ?? document
}

/** The window that shows `doc`, for its viewport size and its scroll and resize events. */
export function hostWindow(doc: Document): Window {
  return doc.defaultView ?? window
}
