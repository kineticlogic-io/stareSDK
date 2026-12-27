import { useCallback, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react'

/**
 * A panel at one side of a row whose width the user drags, kept as a percentage of the row.
 *
 * It is a flex child of its parent row: the parent is `display: flex` and the panel takes
 * `percent` of the parent's width. The handle sits on the panel's inner edge (the left edge of a
 * right panel) and is a focusable `separator`: Arrow keys move it one point, Home and End go to
 * the limits. With `storageKey` the chosen percentage is kept in `localStorage`.
 */
export interface ResizableSidePanelProps {
  /** The side of the row the panel sits at. */
  side: 'left' | 'right'
  /** The width, as a percentage of the row, before the user resizes it. */
  defaultPercent: number
  /** The narrowest the panel gets, as a percentage of the row. Defaults to 15. */
  minPercent?: number
  /** The widest the panel gets, as a percentage of the row. Defaults to 70. */
  maxPercent?: number
  /** `localStorage` key for the user's percentage. Omit to keep it for the mount only. */
  storageKey?: string
  /** Names the handle for assistive technology, e.g. "Resize Sources". */
  handleLabel: string
  children: ReactNode
  /** Styles of the panel's content box (padding, scrolling, layout). */
  style?: CSSProperties
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function storedPercent(storageKey: string | undefined): number | null {
  if (!storageKey) return null
  try {
    const stored = Number.parseFloat(localStorage.getItem(storageKey) ?? '')
    return Number.isFinite(stored) ? stored : null
  } catch {
    // Storage disabled: the panel starts at its default width.
    return null
  }
}

function storePercent(storageKey: string | undefined, percent: number) {
  if (!storageKey) return
  try {
    localStorage.setItem(storageKey, String(percent))
  } catch {
    // Storage full or disabled: the width holds for this mount.
  }
}

const KEY_STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 }

export function ResizableSidePanel({ side, defaultPercent, minPercent = 15, maxPercent = 70, storageKey, handleLabel, children, style }: ResizableSidePanelProps) {
  const [percent, setPercent] = useState(() => clamp(storedPercent(storageKey) ?? defaultPercent, minPercent, maxPercent))
  const panel = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const isRight = side === 'right'

  const set = useCallback((next: number, keep: boolean) => {
    const clamped = Math.round(clamp(next, minPercent, maxPercent) * 10) / 10
    setPercent(clamped)
    if (keep) storePercent(storageKey, clamped)
  }, [minPercent, maxPercent, storageKey])

  /** The panel's width for a pointer at `clientX`, as a percentage of the row. */
  const percentAt = (clientX: number): number | null => {
    const row = panel.current?.parentElement?.getBoundingClientRect()
    if (!row || row.width <= 0) return null
    return ((isRight ? row.right - clientX : clientX - row.left) / row.width) * 100
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragging.current = true
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* no active pointer: the drag still works without capture */ }
    e.preventDefault()
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return
    const next = percentAt(e.clientX)
    if (next !== null) set(next, false)
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return
    dragging.current = false
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* capture already released */ }
    const next = percentAt(e.clientX)
    set(next ?? percent, true)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // An arrow moves the handle the way it points: toward the panel narrows it.
    const step = KEY_STEPS[e.key]
    const next = step !== undefined ? percent + (isRight ? -step : step) : e.key === 'Home' ? minPercent : e.key === 'End' ? maxPercent : null
    if (next === null) return
    e.preventDefault()
    set(next, true)
  }

  return (
    <div ref={panel} className="ui-resizable-side-panel" style={{ position: 'relative', flex: `0 0 ${percent}%`, minWidth: 0, display: 'flex', boxSizing: 'border-box' }}>
      <div
        role="separator" tabIndex={0} aria-orientation="vertical" aria-label={handleLabel}
        aria-valuenow={Math.round(percent)} aria-valuemin={minPercent} aria-valuemax={maxPercent}
        className="ui-resizable-side-panel__handle" data-side={side}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={onKeyDown}
      />
      <div style={{ flex: 1, minWidth: 0, boxSizing: 'border-box', ...style }}>{children}</div>
    </div>
  )
}
