/**
 * Modal — the standard app modal. Use this for every modal/dialog; do not
 * hand-roll fixed-inset overlays.
 *
 * Guarantees:
 *  - ALWAYS portaled to <body>, so it escapes any parent stacking context
 *    (a modal rendered deep in a docked panel still covers the whole screen).
 *  - Greys the screen behind it (backdrop).
 *  - Sits above every in-page control at z-index 5000, below the
 *    ClassificationBanner (9999), which stays visible at all times.
 *  - Body scrolls vertically when content is taller than the viewport.
 *  - Esc key and backdrop click close. Compositor-safe fade/lift (framer-motion).
 *  - Resizable via the bottom-right corner grip (default on; opt out with
 *    resizable={false}). On first resize the dialog pins to its current
 *    viewport position so the dragged corner tracks the cursor 1:1.
 *
 * The parent controls mount (render <Modal> only when open).
 */

import { useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { TbX } from 'react-icons/tb'
import { CornerGrip } from '../internal/CornerGrip.js'
import { Button } from './Button.js'
import { hostWindow, useHostDocument, useWindowChanged } from '../internal/hostDocument.js'

export interface ModalProps {
  onClose: () => void
  /** Title bar text (rendered uppercased by the design system). */
  title: string
  children: ReactNode
  /** Content width — px number (default 520) or any CSS width string (e.g. '70vw').
   *  Caps at the viewport width via maxWidth. */
  width?: number | string
  /** Optional controls rendered in the title bar, left of the close button. */
  titleActions?: ReactNode
  /** Corner resize grip (default true). Set false for small fixed dialogs. */
  resizable?: boolean
}

const MIN_W = 320
const MIN_H = 180
const VIEWPORT_MARGIN = 16

/** Open modals, oldest first, each with the document it shows in. Escape closes only that
 *  document's topmost, so a modal opened from another (e.g. Classify over a workspace editor) never
 *  takes its parent down with it, and each browser window's Escape closes its own. */
const openModals: object[] = []
const modalDocument = new WeakMap<object, Document>()

function topmostIn(doc: Document): object | undefined {
  return openModals.filter(m => modalDocument.get(m) === doc).at(-1)
}

/** Escape closes only the topmost open modal. */
function useTopmostEscape(onClose: () => void) {
  const doc = useHostDocument()
  const [token] = useState(() => ({}))
  useEffect(() => {
    openModals.push(token)
    return () => {
      const i = openModals.lastIndexOf(token)
      if (i >= 0) openModals.splice(i, 1)
    }
  }, [token])
  // A pane moving window keeps its dialogs' order: only the document changes.
  useEffect(() => { modalDocument.set(token, doc) }, [token, doc])
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && topmostIn(doc) === token) onClose()
    }
    doc.addEventListener('keydown', handler)
    return () => doc.removeEventListener('keydown', handler)
  }, [onClose, token, doc])
}

/**
 * The corner-grip resize. The box is null until the first resize, and the dialog stays centred
 * with its natural height; after it, the dialog is pinned at the captured rect with an explicit
 * size, so the corner follows the pointer exactly.
 */
function useCornerResize(ref: RefObject<HTMLDivElement | null>) {
  const doc = useHostDocument()
  const win = hostWindow(doc)
  // null until the first resize — the dialog stays flex-centered with natural
  // height. After a resize it is pinned (position:fixed at the captured rect)
  // with an explicit width/height so the corner follows the pointer exactly.
  const [box, setBox] = useState<{ left: number; top: number; w: number; h: number } | null>(null)
  // In another browser window the dialog centres again.
  if (useWindowChanged(win)) setBox(null)

  const onGripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const dialog = ref.current
    if (!dialog) return
    e.preventDefault()
    e.stopPropagation()
    const rect = dialog.getBoundingClientRect()
    const startX = e.clientX
    const startY = e.clientY
    const start = { left: rect.left, top: rect.top, w: rect.width, h: rect.height }
    setBox(start)

    const onMove = (ev: PointerEvent) => {
      const maxW = win.innerWidth - start.left - VIEWPORT_MARGIN
      const maxH = win.innerHeight - start.top - VIEWPORT_MARGIN
      const w = Math.min(Math.max(start.w + (ev.clientX - startX), MIN_W), Math.max(MIN_W, maxW))
      const h = Math.min(Math.max(start.h + (ev.clientY - startY), MIN_H), Math.max(MIN_H, maxH))
      setBox({ ...start, w, h })
    }
    const onUp = () => {
      doc.removeEventListener('pointermove', onMove)
      doc.removeEventListener('pointerup', onUp)
    }
    doc.addEventListener('pointermove', onMove)
    doc.addEventListener('pointerup', onUp)
  }
  return { box, onGripPointerDown }
}

function ModalHeader({ title, titleActions, onClose }: { title: string; titleActions?: ReactNode; onClose: () => void }) {
  return (
    <div
      className="ui-modal__header"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-xs)',
        padding: 'var(--space-md) var(--space-lg)',
        borderBottom: '1px solid var(--color-glass-border)',
        flexShrink: 0,
      }}
    >
      <div
        className="ui-modal__title"
        style={{
          flex: 1,
          fontSize: 13,
          fontWeight: 600,
          color: 'var(--color-accent)',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          fontFamily: 'var(--look-display-font, var(--font-mono))',
        }}
      >
        {title}
      </div>
      {titleActions}
      <Button size="xs" variant="ghost" icon={<TbX />} aria-label="Close modal" title="Close" onClick={onClose} />
    </div>
  )
}

export function Modal({ onClose, title, children, width = 520, titleActions, resizable = true }: ModalProps) {
  const doc = useHostDocument()
  useTopmostEscape(onClose)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const { box, onGripPointerDown } = useCornerResize(dialogRef)

  return createPortal(
    <AnimatePresence>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        // Tells ContextMenu and Popover that a press here is not outside them: a confirm dialog
        // they opened must not close them.
        data-portal-overlay=""
        style={{
          position: 'fixed',
          inset: 0,
          // eslint-disable-next-line no-restricted-syntax -- the dimming scrim is the same in every theme, not chrome
          background: 'rgba(0,0,0,0.6)',
          // Above in-page controls; below the ClassificationBanner (9999).
          zIndex: 5000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'var(--space-lg)',
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        onClick={e => { if (e.target === e.currentTarget) onClose() }}
      >
        <motion.div
          ref={dialogRef}
          className="ui-modal"
          style={{
            ...(box
              ? {
                  position: 'fixed' as const,
                  left: box.left,
                  top: box.top,
                  width: box.w,
                  height: box.h,
                  margin: 0,
                }
              : { width }),
            maxWidth: 'calc(100vw - 32px)',
            maxHeight: 'calc(100vh - 96px)',
            background: 'var(--look-glass-bg, var(--color-glass-bg))',
            border: '1px solid var(--color-glass-border)',
            borderRadius: 8,
            fontFamily: 'var(--font-sans)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.15 }}
          onClick={e => e.stopPropagation()}
        >
          <ModalHeader title={title} titleActions={titleActions} onClose={onClose} />

          {/* Scrollable body */}
          <div
            style={{
              padding: 'var(--space-lg)',
              overflowY: 'auto',
              flex: 1,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-md)',
            }}
          >
            {children}
          </div>

          {resizable && <CornerGrip label="Resize modal" inset={2} size={18} iconSize={14} onPointerDown={onGripPointerDown} />}
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    doc.body,
  )
}
