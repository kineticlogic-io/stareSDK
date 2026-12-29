/**
 * TypeaheadPicker — shared debounced-query → dropdown → keyboard-nav → select shell, for search
 * bars, inline link pickers and entity-picker fields.
 *
 * `TypeaheadPicker` itself is PRESENTATIONAL: it owns the glass dropdown panel, row
 * hover/highlight styling, the loading/error/empty states, outside-click + Escape dismissal,
 * and `role="listbox"` / `role="option"` / `aria-activedescendant` wiring. It owns NO fetching
 * and NO query state — `highlightIndex` is controlled by the consumer (mouse hover inside this
 * component calls `onHighlightChange`; keyboard nav is the consumer's own concern, typically
 * via `useTypeaheadKeyboard` below).
 *
 * Outside-click dismissal convention: the panel walks up to its OWN DOM parent
 * (`panelRef.current.parentElement`) as the "inside" boundary — so a consumer must render its
 * anchor input/textarea as a SIBLING of `<TypeaheadPicker>` inside one `position: relative`
 * wrapper div (exactly the structure both `WikiSearchBar` and `ArticleEditor`'s `[[` picker
 * already use). A click on the anchor input itself is therefore never treated as "outside."
 *
 * The list opens in the browser's top layer (the HTML `popover` attribute), so a dialog or a
 * scrolling panel around the input never cuts it off, and above the input when there is more room
 * there. Escape closes the list and leaves a `Modal` around it open.
 *
 * `footer` is a generic trailing slot, always rendered (regardless of loading/error/empty/items
 * state) directly below the state body — the CONSUMER decides what (if anything) appears there
 * per state (e.g. a "Retry" action during `error`, a "Create new" CTA during a canEdit
 * zero-results case, a "See all results" row when items are present). This keeps
 * `TypeaheadPicker` itself free of any domain-specific copy or actions.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type React from 'react'
import { BANNER_HEIGHT_PX } from './ClassificationBanner.js'
import { placePopover } from './Popover.js'
import { glass } from '../internal/styles.js'
import { typeaheadOptionId } from './TypeaheadPicker.helpers.js'
import { hostWindow, useHostDocument } from '../internal/hostDocument.js'
import { usePanelEscape } from '../internal/panelLayer.js'

/** Default debounce, matching WikiSearchBar's original SEARCH_DEBOUNCE_MS exactly. */
export const SEARCH_DEBOUNCE_MS = 300

export interface TypeaheadRowState {
  /** True when this row is the currently keyboard/mouse-highlighted row (drives the panel's own background tint). */
  highlighted: boolean
  /** True while the pointer is directly over this row (independent of keyboard highlight). */
  hovered: boolean
}

export interface TypeaheadPickerProps<T> {
  open: boolean
  items: T[]
  getKey: (item: T) => string
  renderRow: (item: T, state: TypeaheadRowState) => React.ReactNode
  onSelect: (item: T) => void
  onDismiss: () => void
  highlightIndex: number
  onHighlightChange: (index: number) => void
  loading?: boolean
  error?: string | null
  emptyCopy?: string
  footer?: React.ReactNode
  ariaLabel?: string
  anchor?: 'below-input' | 'below-container'
}

/** The tallest list, in px; the room around the input can lower it. */
const MAX_HEIGHT = 480
/** The room the list wants before it opens above the input: fixed, so it never jumps sides as typing narrows it. */
const WANTED_HEIGHT = 240
/** Between the input and the list, in px. */
const GAP = 6

const panelBaseStyle: React.CSSProperties = {
  ...glass,
  zIndex: 20,
  color: 'inherit',
  boxSizing: 'border-box',
  maxHeight: MAX_HEIGHT,
  overflowY: 'auto',
  display: 'flex',
  flexDirection: 'column',
}

/** `below-input` is placed by `useTopLayer`; the browser's own popover box is reset. */
const anchorStyle: Record<NonNullable<TypeaheadPickerProps<unknown>['anchor']>, React.CSSProperties> = {
  'below-input': { position: 'fixed', margin: 0, padding: 0, right: 'auto' },
  'below-container': {
    position: 'absolute',
    left: 'var(--space-md)',
    bottom: 'var(--space-md)',
    minWidth: 220,
    maxWidth: 'calc(100% - var(--space-lg))',
  },
}

/** Whether `rect` has scrolled out of the box of `scrolled`, or out of the window when the page itself scrolled. */
function scrolledAway(rect: DOMRect, scrolled: Node, win: Window): boolean {
  const box = scrolled.nodeType === Node.ELEMENT_NODE ? (scrolled as Element).getBoundingClientRect() : { top: BANNER_HEIGHT_PX, bottom: win.innerHeight - BANNER_HEIGHT_PX }
  return rect.bottom < box.top || rect.top > box.bottom
}

/**
 * Shows the list in the top layer and keeps it on its input's wrapper as things scroll and resize.
 * Nothing clips the top layer, so a list whose input scrolls out of sight closes.
 */
function useTopLayer(active: boolean, panelRef: React.RefObject<HTMLDivElement | null>, onDismiss: () => void) {
  const doc = useHostDocument()
  const dismissRef = useRef(onDismiss)
  useEffect(() => { dismissRef.current = onDismiss }, [onDismiss])
  useLayoutEffect(() => {
    const panel = panelRef.current
    const wrapper = panel?.parentElement
    if (!active || !panel || !wrapper) return
    const win = hostWindow(doc)
    const place = () => {
      const rect = wrapper.getBoundingClientRect()
      const at = placePopover(rect, { width: win.innerWidth, height: win.innerHeight }, { align: 'start', gap: GAP, minWidth: rect.width, estimatedHeight: WANTED_HEIGHT })
      Object.assign(panel.style, {
        left: `${at.left}px`,
        width: `${rect.width}px`,
        top: at.top === undefined ? 'auto' : `${at.top}px`,
        bottom: at.bottom === undefined ? 'auto' : `${at.bottom}px`,
        maxHeight: `${Math.min(MAX_HEIGHT, at.maxHeight)}px`,
      })
    }
    // Absent in a DOM without the Popover API, where the list is only `fixed`.
    panel.showPopover?.()
    place()
    const onScroll = (e: Event) => {
      const scrolled = e.target as Node
      if (!scrolled.contains(wrapper)) return
      if (scrolledAway(wrapper.getBoundingClientRect(), scrolled, win)) dismissRef.current()
      else place()
    }
    const resized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    resized?.observe(wrapper)
    resized?.observe(panel)
    doc.addEventListener('scroll', onScroll, true)
    win.addEventListener('resize', place)
    return () => {
      resized?.disconnect()
      doc.removeEventListener('scroll', onScroll, true)
      win.removeEventListener('resize', place)
    }
  }, [active, panelRef, doc])
}

const hintStyleRegular: React.CSSProperties = {
  padding: 'var(--space-md)',
  fontSize: 15,
  color: 'var(--color-text-secondary)',
}

const hintStyleBold: React.CSSProperties = {
  padding: 'var(--space-md)',
  fontSize: 15,
  fontWeight: 600,
  color: 'var(--color-text-primary)',
}

const errorTextStyle: React.CSSProperties = {
  padding: 'var(--space-md)',
  fontSize: 15,
  color: 'var(--color-destructive)',
}

const rowStyle: React.CSSProperties = {
  padding: 'var(--space-sm) var(--space-md)',
  cursor: 'pointer',
  fontFamily: 'var(--font-sans)',
}

export function TypeaheadPicker<T>({
  open,
  items,
  getKey,
  renderRow,
  onSelect,
  onDismiss,
  highlightIndex,
  onHighlightChange,
  loading = false,
  error = null,
  emptyCopy,
  footer,
  ariaLabel,
  anchor = 'below-input',
}: TypeaheadPickerProps<T>) {
  const doc = useHostDocument()
  const panelRef = useRef<HTMLDivElement | null>(null)
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)

  useTopLayer(open && anchor === 'below-input', panelRef, onDismiss)
  usePanelEscape(open, onDismiss)
  useEffect(() => {
    if (!open) return
    const handlePointer = (e: MouseEvent) => {
      const boundary = panelRef.current?.parentElement
      if (boundary && !boundary.contains(e.target as Node)) onDismiss()
    }
    doc.addEventListener('mousedown', handlePointer)
    return () => {
      doc.removeEventListener('mousedown', handlePointer)
    }
  }, [open, onDismiss, doc])

  if (!open) return null

  return (
    <div
      ref={panelRef}
      role="listbox"
      aria-label={ariaLabel}
      popover={anchor === 'below-input' ? 'manual' : undefined}
      // Keep the owning input/textarea focused on a row click (its onBlur would otherwise
      // close the picker before onClick fires) — matches the [[ picker's original guard.
      onMouseDown={e => e.preventDefault()}
      style={{ ...panelBaseStyle, ...anchorStyle[anchor] }}
    >
      {loading ? (
        <div style={hintStyleRegular}>Searching&hellip;</div>
      ) : error ? (
        <div style={errorTextStyle}>{error}</div>
      ) : items.length === 0 ? (
        emptyCopy ? <div style={hintStyleBold}>{emptyCopy}</div> : null
      ) : (
        items.map((item, i) => {
          const key = getKey(item)
          const highlighted = i === highlightIndex
          const hovered = hoveredKey === key
          return (
            <div
              key={key}
              id={typeaheadOptionId(key)}
              role="option"
              aria-selected={highlighted}
              onMouseEnter={() => {
                onHighlightChange(i)
                setHoveredKey(key)
              }}
              onMouseLeave={() => setHoveredKey(prev => (prev === key ? null : prev))}
              onClick={() => onSelect(item)}
              style={{ ...rowStyle, background: highlighted ? 'var(--highlight-bg)' : 'transparent' }}
            >
              {renderRow(item, { highlighted, hovered })}
            </div>
          )
        })
      )}
      {footer}
    </div>
  )
}

export interface UseTypeaheadKeyboardOptions {
  open: boolean
  itemCount: number
  highlightIndex: number
  onHighlightChange: (index: number) => void
  onCommit: () => void
  onDismiss: () => void
}

export interface UseDebouncedQueryResult<T> {
  /** null = no search has resolved yet for the current (non-empty) query; [] = resolved, zero hits. */
  items: T[] | null
  loading: boolean
  error: string | null
  retry: () => void
}
