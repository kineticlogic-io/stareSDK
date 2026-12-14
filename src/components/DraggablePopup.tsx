/**
 * DraggablePopup — the draggable floating popup shell.
 *
 * Dragged by its header, with the position persisted under `storageKey` (`useDraggable`), and
 * resized from its bottom-right corner (opt out with `resizable={false}`); a resized popup becomes
 * a column with a scrolling body, and its size persists too.
 *
 * It is portaled to document.body, outside any map's DOM, so native pointer, click and wheel events
 * on it never reach a map's drag or picking handlers; React events still bubble through the React
 * tree. Callers override the container and header styles to keep their own look.
 */

import React, { useEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { TbChevronDownRight } from 'react-icons/tb'
import { useDraggable, type DragPos } from '../internal/useDraggable.js'

export interface DraggablePopupProps {
  /** localStorage key — passed straight to useDraggable. */
  storageKey: string
  /** Default position, used only when no valid localStorage value exists. */
  getDefaultPos: () => DragPos
  /** Title rendered next to the grip (omit when caller renders its own title node). */
  title?: React.ReactNode
  /** Content rendered BETWEEN the grip and the title region (e.g. a back button). */
  headerLeft?: React.ReactNode
  /** Right-aligned controls/close; wrapped so a click never starts a drag. */
  headerRight?: React.ReactNode
  /** Body content. */
  children: React.ReactNode
  /** Container width. Default 320. */
  width?: number
  /** Stacking order. Default 4000. */
  zIndex?: number
  /** Merged LAST onto the container (background/backdropFilter/maxHeight/boxShadow/overflow). */
  containerStyle?: React.CSSProperties
  /** Merged onto the header (e.g. padding overrides). */
  headerStyle?: React.CSSProperties
  /** Optional wrapper style for children. */
  bodyStyle?: React.CSSProperties
  /**
   * Content pinned below the (scrolling) body — use for a control that must stay visible
   * regardless of body scroll (e.g. a multi-hit candidate stepper). Omitted, no wrapper renders.
   */
  footer?: React.ReactNode
  /** Merged onto the footer wrapper div. Ignored when `footer` is omitted. */
  footerStyle?: React.CSSProperties
  /** Forwarded to the container div. */
  containerRef?: React.Ref<HTMLDivElement>
  /** Corner resize grip (default true). Set false for fixed-size popups. */
  resizable?: boolean
}

const MIN_W = 240
const MIN_H = 140
const VIEWPORT_MARGIN = 12

/**
 * Apply a caller-forwarded `containerRef` (function or object ref) to the portaled container. At
 * module level, so writing `.current` is not mutating a component prop.
 */
function applyContainerRef(containerRef: DraggablePopupProps['containerRef'], el: HTMLDivElement | null) {
  if (typeof containerRef === 'function') containerRef(el)
  else if (containerRef && typeof containerRef === 'object') {
    containerRef.current = el
  }
}

/** Read a persisted resize size for `storageKey`, clamped to sane bounds. */
function loadPersistedSize(storageKey: string): { w: number; h: number } | null {
  try {
    const raw = localStorage.getItem(`${storageKey}:size`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { w?: unknown; h?: unknown }
    if (typeof parsed?.w !== 'number' || typeof parsed?.h !== 'number') return null
    const maxW = typeof window !== 'undefined' ? window.innerWidth - VIEWPORT_MARGIN : parsed.w
    const maxH = typeof window !== 'undefined' ? window.innerHeight - VIEWPORT_MARGIN : parsed.h
    return {
      w: Math.min(Math.max(parsed.w, MIN_W), Math.max(MIN_W, maxW)),
      h: Math.min(Math.max(parsed.h, MIN_H), Math.max(MIN_H, maxH)),
    }
  } catch {
    return null
  }
}

type Size = { w: number; h: number }

function sizedContainerStyle(size: Size): React.CSSProperties {
  // While explicitly sized, a column-flex box with an internally scrolling body; this wins over
  // containerStyle so resizing works for every caller.
  return { width: size.w, height: size.h, maxWidth: 'none', maxHeight: 'none', display: 'flex', flexDirection: 'column', overflow: 'hidden' }
}

/**
 * Stops native wheel and double-click events at the popup so they never reach a map beneath it.
 * stopPropagation only, so the popup's own overflow still scrolls; never pointer or mouse events,
 * which would stop React's own listeners at the app root.
 */
function useNativeEventIsolation(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const stop = (e: Event) => e.stopPropagation()
    el.addEventListener('wheel', stop)
    el.addEventListener('dblclick', stop)
    return () => {
      el.removeEventListener('wheel', stop)
      el.removeEventListener('dblclick', stop)
    }
  }, [ref])
}

/** The corner-grip resize: an explicit size once resized (null = natural sizing), persisted. */
function useResize(storageKey: string, ref: RefObject<HTMLDivElement | null>) {
  // Explicit size once the user has resized; null = natural (caller-styled) sizing. Seeded from
  // localStorage so a resize persists across mounts/reloads (keyed off `storageKey`, same as the
  // drag position — a separate `:size` entry).
  const [size, setSize] = useState<{ w: number; h: number } | null>(() => loadPersistedSize(storageKey))

  const onGripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current
    if (!el) return
    e.preventDefault()
    e.stopPropagation()
    const rect = el.getBoundingClientRect()
    const startX = e.clientX
    const startY = e.clientY
    const start = { w: rect.width, h: rect.height }

    const onMove = (ev: PointerEvent) => {
      const maxW = window.innerWidth - rect.left - VIEWPORT_MARGIN
      const maxH = window.innerHeight - rect.top - VIEWPORT_MARGIN
      setSize({
        w: Math.min(Math.max(start.w + (ev.clientX - startX), MIN_W), Math.max(MIN_W, maxW)),
        h: Math.min(Math.max(start.h + (ev.clientY - startY), MIN_H), Math.max(MIN_H, maxH)),
      })
    }
    const onUp = () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      // Persist the final size (functional read → latest, not the pointerdown-stale closure).
      setSize(s => {
        if (s) {
          try {
            localStorage.setItem(`${storageKey}:size`, JSON.stringify(s))
          } catch {
            /* storage full / disabled — resize still applies for this session */
          }
        }
        return s
      })
    }
    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
  }
  return { size, onGripPointerDown }
}

interface PopupHeaderProps {
  dragHandleProps: ReturnType<typeof useDraggable>['dragHandleProps']
  headerStyle?: React.CSSProperties
  title?: React.ReactNode
  headerLeft?: React.ReactNode
  headerRight?: React.ReactNode
}

function PopupHeader({ dragHandleProps, headerStyle, title, headerLeft, headerRight }: PopupHeaderProps) {
  return (
    <div
      {...dragHandleProps}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '6px 8px',
        borderBottom: '1px solid var(--color-glass-border)',
        background: 'var(--surface-layer-2)',
        flexShrink: 0,
        ...dragHandleProps.style,
        ...headerStyle,
      }}
    >
      <span style={{ color: 'var(--color-text-secondary)', fontSize: 12, flexShrink: 0 }}>⠿</span>
      {headerLeft}
      {title != null && (
        <span style={{ color: 'var(--color-accent)', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: 11 }}>
          {title}
        </span>
      )}
      {headerRight != null && <span style={{ flex: 1 }} />}
      {headerRight != null && (
        <div onPointerDown={e => e.stopPropagation()}>{headerRight}</div>
      )}
    </div>
  )
}

function ResizeGrip({ onPointerDown }: { onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void }) {
  return (
    <div
      role="separator"
      aria-label="Resize popup"
      onPointerDown={onPointerDown}
      style={{
        position: 'absolute',
        right: 1,
        bottom: 1,
        width: 16,
        height: 16,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'nwse-resize',
        color: 'var(--color-text-secondary)',
        opacity: 0.7,
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      <TbChevronDownRight size={12} />
    </div>
  )
}

export function DraggablePopup({
  storageKey,
  getDefaultPos,
  title,
  headerLeft,
  headerRight,
  children,
  width = 320,
  zIndex = 4000,
  containerStyle,
  headerStyle,
  bodyStyle,
  footer,
  footerStyle,
  containerRef,
  resizable = true,
}: DraggablePopupProps) {
  const { pos, dragHandleProps } = useDraggable(storageKey, getDefaultPos)
  const localRef = useRef<HTMLDivElement | null>(null)
  const setRefs = (el: HTMLDivElement | null) => {
    localRef.current = el
    applyContainerRef(containerRef, el)
  }

  const { size, onGripPointerDown } = useResize(storageKey, localRef)
  useNativeEventIsolation(localRef)
  const sizedContainer: React.CSSProperties = size ? sizedContainerStyle(size) : {}
  const sizedBody: React.CSSProperties = size ? { flex: 1, minHeight: 0, overflowY: 'auto' } : {}

  return createPortal(
    <div
      ref={setRefs}
      style={{
        position: 'fixed',
        left: pos.x,
        top: pos.y,
        width,
        zIndex,
        pointerEvents: 'auto',
        background: 'var(--color-glass-bg)',
        border: '1px solid var(--color-glass-border)',
        borderRadius: 8,
        fontFamily: 'var(--font-mono)',
        ...containerStyle,
        ...sizedContainer,
      }}
    >
      <PopupHeader dragHandleProps={dragHandleProps} headerStyle={headerStyle} title={title} headerLeft={headerLeft} headerRight={headerRight} />
      {bodyStyle || size
        ? <div style={{ ...bodyStyle, ...sizedBody }}>{children}</div>
        : children}
      {footer != null && (
        <div style={{ flexShrink: 0, ...footerStyle }} onPointerDown={e => e.stopPropagation()}>
          {footer}
        </div>
      )}
      {resizable && <ResizeGrip onPointerDown={onGripPointerDown} />}
    </div>,
    document.body,
  )
}
