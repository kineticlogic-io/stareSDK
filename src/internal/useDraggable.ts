/**
 * useDraggable — shared drag-to-move + position-persistence for floating panels.
 *
 * Used by DraggablePopup (the shared draggable-popup shell, e.g. FeatureAttributePopup,
 * TrackResultsList) so every floating panel uses the same draggable behaviour and
 * remembers where the operator put it (localStorage).
 *
 * Usage:
 *   const { pos, dragHandleProps } = useDraggable('mykey', () => ({ x: 40, y: 80 }))
 *   <div style={{ position:'fixed', left: pos.x, top: pos.y }}>
 *     <header {...dragHandleProps}>drag me</header>
 *   </div>
 */

import { useState, useRef, useEffect, useCallback } from 'react'
import { hostWindow, useHostDocument, useWindowChanged } from './hostDocument.js'

export interface DragPos { x: number; y: number }

/**
 * Minimum top (px) a draggable panel may occupy: the fixed page header height.
 * Without this floor a panel can be dragged up underneath the header, where its
 * own drag handle becomes unreachable. Matches --page-header-height (default 52).
 */
const HEADER_OFFSET = 52

function clampPos(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), Math.max(lo, hi))
}

/** `p` kept inside `win`, below the page header, with its drag handle reachable. */
function keepOnScreen(p: DragPos, win: Window): DragPos {
  return {
    x: clampPos(p.x, 0, win.innerWidth - 80),
    y: clampPos(p.y, HEADER_OFFSET, win.innerHeight - 40),
  }
}

export function useDraggable(storageKey: string, getDefault: () => DragPos) {
  const doc = useHostDocument()
  const win = hostWindow(doc)
  const [pos, setPos] = useState<DragPos>(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const p = JSON.parse(raw) as DragPos
        if (typeof p?.x === 'number' && typeof p?.y === 'number') return keepOnScreen(p, win)
      }
    } catch { /* ignore malformed storage */ }
    return getDefault()
  })

  const draggingRef = useRef(false)
  const offsetRef = useRef({ dx: 0, dy: 0 })

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    draggingRef.current = true
    offsetRef.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* not capturable (synthetic event or pointer gone): the drag still works */ }
    e.preventDefault()
  }, [pos.x, pos.y])

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!draggingRef.current) return
    setPos(keepOnScreen({ x: e.clientX - offsetRef.current.dx, y: e.clientY - offsetRef.current.dy }, win))
  }, [win])

  const onPointerUp = useCallback((e: React.PointerEvent) => {
    if (!draggingRef.current) return
    draggingRef.current = false
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* capture never taken or already released */ }
    setPos(p => {
      try { localStorage.setItem(storageKey, JSON.stringify(p)) } catch { /* storage full or disabled: the position still applies for this session */ }
      return p
    })
  }, [storageKey])

  // Keep the panel on-screen when the window shrinks or the panel moves to another window.
  if (useWindowChanged(win)) setPos(p => keepOnScreen(p, win))
  useEffect(() => {
    function onResize() {
      setPos(p => keepOnScreen(p, win))
    }
    win.addEventListener('resize', onResize)
    return () => win.removeEventListener('resize', onResize)
  }, [win])

  const dragHandleProps = {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    style: { cursor: 'move' as const, touchAction: 'none' as const },
  }

  return { pos, dragHandleProps }
}
