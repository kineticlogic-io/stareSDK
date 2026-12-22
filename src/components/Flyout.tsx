/**
 * Flyout — an anchored, filterable, keyboard-navigable list of items with a favourites section and
 * disabled items that say why (a tool rail's tool picker).
 *
 * - Renders nothing when closed; open, a panel portaled to `<body>` beside `anchorRef`, flipped to
 *   stay inside the viewport.
 * - Escape and a press outside close it. A press on the trigger does not: the trigger's own
 *   `onClick` toggles `open`. A press inside a `data-portal-overlay` counts as inside.
 * - `filterable` adds a debounced filter box, focused on open.
 * - Arrow keys move `aria-activedescendant` through enabled items; Enter activates the active one.
 *   Disabled items are skipped, dimmed, and carry their reason as `title` and `aria-label`.
 * - `footer` always renders, including when the filter matches nothing.
 * - Focus returns to the trigger when it closes.
 * - Sits at the in-page-control layer of `ContextMenu` (4900): below `Modal` (5000) and the
 *   classification banner (9999).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import { TbBookmark, TbBookmarkFilled } from 'react-icons/tb'
import { SEARCH_DEBOUNCE_MS } from './TypeaheadPicker.js'
import { hostWindow, inPortalOverlay, useHostDocument } from '../internal/hostDocument.js'

/** A single row in a `Flyout`. Data-only — `Flyout` owns all rendering. */
export interface FlyoutItem {
  id: string
  label: string
  icon?: ReactNode
  /** Rendered right-aligned in the row, e.g. `'H'`. */
  shortcut?: string
  /** One-line hint, rendered as the row's secondary line when the item is enabled. */
  hint?: string
  disabled?: boolean
  /** Required (in substance) when `disabled` is true — carried as the row's `title` +
   *  `aria-label` and shown as the secondary line in place of `hint`. */
  disabledReason?: string
  /** Whether this item is currently pinned as a favourite — `Flyout` groups favourited
   *  items into a leading "Favourites" section; it does not persist this itself. */
  favourite?: boolean
  /** The heading the item is listed under. Items keep their order within a section, and sections
   *  follow the order their first item appears in. */
  section?: string
}

export interface FlyoutProps {
  open: boolean
  onClose: () => void
  /** The trigger element this flyout is anchored to and returns focus to on close. */
  anchorRef: RefObject<HTMLElement | null>
  items: FlyoutItem[]
  onSelect: (id: string) => void
  /** Renders a debounced filter box, focused on open. Default false. */
  filterable?: boolean
  filterPlaceholder?: string
  /** Always rendered, regardless of the filtered item list's state — matches TypeaheadPicker's
   *  documented `footer` contract; the place for an "Add … tool…" action. */
  footer?: ReactNode
  ariaLabel: string
  /** Present (and non-undefined) to render a bookmark-pin affordance on every row; omit to hide
   *  favourites entirely. Called with the item's id when its pin is clicked. */
  onToggleFavourite?: (id: string) => void
  /** Estimated panel width/height for the viewport edge-flip math (mirrors `ContextMenu`'s own
   *  `width`/`estimatedHeight` props). */
  width?: number
  estimatedHeight?: number
  /** Where it opens: `right` of the anchor (a tool rail, the default) or `below` it (a toolbar row). */
  side?: 'right' | 'below'
}

let panelSeq = 0

const sectionHeaderStyle: CSSProperties = {
  padding: '4px 12px 4px',
  fontSize: 9,
  fontWeight: 600,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'var(--color-text-secondary)',
}

type ElRef<T> = RefObject<T | null>

/**
 * The filter query (debounced) and the items it keeps, favourites first. Opening resets the
 * query and focuses the filter box, or the panel; closing gives focus back to the trigger.
 * The active item lives here too, so each open resets it with the query.
 */
function useFilter(open: boolean, items: FlyoutItem[], filterable: boolean, anchorRef: ElRef<HTMLElement>, panelRef: ElRef<HTMLDivElement>, inputRef: ElRef<HTMLInputElement>) {
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)
  const wasOpenRef = useRef(false)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(t)
  }, [query])

  // Acts only on the open and close edges (wasOpenRef), so the caller's changing `items` and
  // `onClose` identities do nothing.
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      wasOpenRef.current = true
      // eslint-disable-next-line react-hooks/set-state-in-effect -- each open starts from an empty filter and no active item
      setQuery('')
      setDebouncedQuery('')
      setActiveId(null)
      const t = setTimeout(() => {
        if (filterable) inputRef.current?.focus()
        else panelRef.current?.focus()
      }, 0)
      return () => clearTimeout(t)
    }
    if (!open && wasOpenRef.current) {
      wasOpenRef.current = false
      anchorRef.current?.focus()
    }
    return undefined
  }, [open, filterable, anchorRef, panelRef, inputRef])

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase()
    if (!q) return items
    return items.filter(it => it.label.toLowerCase().includes(q))
  }, [items, debouncedQuery])

  const favourites = useMemo(() => filtered.filter(it => it.favourite), [filtered])
  const rest = useMemo(() => bySection(filtered.filter(it => !it.favourite)), [filtered])
  const ordered = useMemo(() => [...favourites, ...rest], [favourites, rest])
  const enabledIds = useMemo(() => ordered.filter(it => !it.disabled).map(it => it.id), [ordered])
  return { query, setQuery, favourites, rest, ordered, enabledIds, activeId, setActiveId }
}

/** Items grouped by section, sections in the order their first item appears, stable within each. */
function bySection(items: FlyoutItem[]): FlyoutItem[] {
  const order = [...new Set(items.map(it => it.section))]
  return [...items].sort((a, b) => order.indexOf(a.section) - order.indexOf(b.section))
}

/** The list's headed runs: a run per section, or one "All tools" run under favourites. */
function headedRuns(favourites: FlyoutItem[], rest: FlyoutItem[]): { heading: string | null; items: FlyoutItem[] }[] {
  const runs: { heading: string | null; items: FlyoutItem[] }[] = []
  if (favourites.length > 0) runs.push({ heading: 'Favourites', items: favourites })
  for (const item of rest) {
    const heading = item.section ?? (favourites.length > 0 ? 'All tools' : null)
    const last = runs[runs.length - 1]
    if (last && last.heading === heading && last.items !== favourites) last.items.push(item)
    else runs.push({ heading, items: [item] })
  }
  return runs
}

/** The panel's viewport position beside or below the anchor, flipped or shifted to stay on screen. */
function panelPosition(anchor: DOMRect | undefined, side: 'right' | 'below', width: number, height: number, vpW: number, vpH: number) {
  if (side === 'below') {
    const left = Math.max(Math.min(anchor?.left ?? 8, vpW - width - 8), 8)
    const below = anchor ? anchor.bottom + 6 : 8
    return { left, top: below + height > vpH ? Math.max(vpH - height - 8, 8) : below }
  }
  const baseLeft = anchor ? anchor.right + 6 : 8
  const baseTop = anchor ? anchor.top : 8
  const left = baseLeft + width > vpW ? Math.max((anchor?.left ?? 0) - width - 6, 8) : baseLeft
  return { left, top: baseTop + height > vpH ? Math.max(vpH - height - 8, 8) : baseTop }
}

/** Escape and a press outside the panel and its trigger close it. */
function useDismiss(open: boolean, onClose: () => void, anchorRef: ElRef<HTMLElement>, panelRef: ElRef<HTMLDivElement>) {
  const doc = useHostDocument()
  useEffect(() => {
    if (!open) return undefined
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    function onMouseDown(e: MouseEvent) {
      const target = e.target as Node
      if (panelRef.current?.contains(target)) return
      if (anchorRef.current?.contains(target)) return
      // An overlay this flyout opened (a confirm dialog) is not outside it.
      if (inPortalOverlay(target)) return
      onClose()
    }
    doc.addEventListener('keydown', onKeyDown)
    doc.addEventListener('mousedown', onMouseDown)
    return () => {
      doc.removeEventListener('keydown', onKeyDown)
      doc.removeEventListener('mousedown', onMouseDown)
    }
  }, [open, onClose, anchorRef, panelRef, doc])
}

/** The active item, moved through enabled items with the arrow keys and activated with Enter. */
function useActiveItem(
  { ordered, enabledIds, activeId, setActiveId }: Pick<ReturnType<typeof useFilter>, 'ordered' | 'enabledIds' | 'activeId' | 'setActiveId'>,
  onSelect: (id: string) => void,
  onClose: () => void,
) {
  const moveActive = useCallback((dir: 1 | -1) => {
    if (enabledIds.length === 0) {
      setActiveId(null)
      return
    }
    const idx = activeId ? enabledIds.indexOf(activeId) : -1
    const next = idx === -1 ? (dir === 1 ? 0 : enabledIds.length - 1) : Math.min(Math.max(idx + dir, 0), enabledIds.length - 1)
    setActiveId(enabledIds[next])
  }, [enabledIds, activeId, setActiveId])

  const commitActive = useCallback(() => {
    if (!activeId) return
    const item = ordered.find(it => it.id === activeId)
    if (!item || item.disabled) return
    onSelect(item.id)
  }, [activeId, ordered, onSelect])

  const handleKeyDown = useCallback((e: ReactKeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      moveActive(1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      moveActive(-1)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      commitActive()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
  }, [moveActive, commitActive, onClose])
  return handleKeyDown
}

interface FilterBoxProps {
  inputRef: ElRef<HTMLInputElement>
  listboxId: string
  activeDomId?: string
  ariaLabel: string
  query: string
  placeholder: string
  onQuery: (q: string) => void
}

function FilterBox({ inputRef, listboxId, activeDomId, ariaLabel, query, placeholder, onQuery }: FilterBoxProps) {
  return (
    <input
      ref={inputRef}
      type="text"
      role="combobox"
      aria-expanded="true"
      aria-controls={listboxId}
      aria-activedescendant={activeDomId}
      aria-label={ariaLabel}
      value={query}
      placeholder={placeholder}
      onChange={e => onQuery(e.target.value)}
      style={{
        border: 'none',
        borderBottom: '1px solid var(--color-glass-border)',
        background: 'transparent',
        color: 'var(--color-text-primary)',
        fontFamily: 'var(--font-sans)',
        fontSize: 12,
        padding: 'var(--space-sm) var(--space-md)',
        outline: 'none',
      }}
    />
  )
}

export function Flyout({
  open,
  onClose,
  anchorRef,
  items,
  onSelect,
  filterable = false,
  filterPlaceholder = 'Filter…',
  footer,
  ariaLabel,
  onToggleFavourite,
  width = 260,
  estimatedHeight = 360,
  side = 'right',
}: FlyoutProps) {
  const doc = useHostDocument()
  const win = hostWindow(doc)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const panelIdRef = useRef<string>('')
  if (!panelIdRef.current) panelIdRef.current = `flyout-${++panelSeq}`
  const panelId = panelIdRef.current
  const listboxId = `${panelId}-listbox`
  const optionDomId = useCallback((itemId: string) => `${panelId}-option-${itemId}`, [panelId])

  const filter = useFilter(open, items, filterable, anchorRef, panelRef, inputRef)
  useDismiss(open, onClose, anchorRef, panelRef)
  const handleKeyDown = useActiveItem(filter, onSelect, onClose)
  const { favourites, rest, activeId, setActiveId } = filter

  if (!open) return null

  const { left, top } = panelPosition(anchorRef.current?.getBoundingClientRect(), side, width, estimatedHeight, win.innerWidth, win.innerHeight)
  const activeDomId = activeId ? optionDomId(activeId) : undefined

  const rows = (list: FlyoutItem[]) => list.map(item => (
    <FlyoutRow
      key={item.id}
      domId={optionDomId(item.id)}
      item={item}
      active={item.id === activeId}
      onSelect={onSelect}
      onHover={setActiveId}
      onToggleFavourite={onToggleFavourite}
    />
  ))

  const panel = (
    <div
      ref={panelRef}
      data-portal-overlay=""
      tabIndex={filterable ? undefined : -1}
      aria-activedescendant={filterable ? undefined : activeDomId}
      onKeyDown={handleKeyDown}
      style={{
        position: 'fixed',
        left,
        top,
        zIndex: 4900,
        width,
        maxHeight: estimatedHeight,
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--color-glass-bg)',
        border: '1px solid var(--color-glass-border)',
        borderRadius: 8,
        boxShadow: 'var(--shadow-standard)',
        fontFamily: 'var(--font-sans)',
        overflow: 'hidden',
        outline: 'none',
      }}
    >
      {filterable && (
        <FilterBox inputRef={inputRef} listboxId={listboxId} activeDomId={activeDomId} ariaLabel={ariaLabel} query={filter.query} placeholder={filterPlaceholder} onQuery={filter.setQuery} />
      )}
      <div
        role="listbox"
        aria-label={ariaLabel}
        id={listboxId}
        style={{ overflowY: 'auto', flex: 1, minHeight: 0, padding: 'var(--space-xs) 0' }}
      >
        {headedRuns(favourites, rest).map(run => (
          <div key={run.heading ?? ''} role="group" aria-label={run.heading ?? undefined}>
            {run.heading && <div style={sectionHeaderStyle}>{run.heading}</div>}
            {rows(run.items)}
          </div>
        ))}
      </div>
      {footer}
    </div>
  )

  return createPortal(panel, doc.body)
}

interface FlyoutRowProps {
  domId: string
  item: FlyoutItem
  active: boolean
  onSelect: (id: string) => void
  onHover: (id: string) => void
  onToggleFavourite?: (id: string) => void
}

function FlyoutRow({ domId, item, active, onSelect, onHover, onToggleFavourite }: FlyoutRowProps) {
  const { id, label, icon, shortcut, hint, disabled = false, disabledReason, favourite = false } = item
  const reason = disabled ? disabledReason : undefined
  return (
    <div
      id={domId}
      role="option"
      aria-selected={active}
      aria-disabled={disabled || undefined}
      title={reason}
      aria-label={reason ? `${label} — ${reason}` : label}
      onMouseEnter={() => { if (!disabled) onHover(id) }}
      onClick={() => { if (!disabled) onSelect(id) }}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-sm)',
        padding: 'var(--space-xs) var(--space-md)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        background: active && !disabled ? 'var(--highlight-bg)' : 'transparent',
        // The rail marks the keyboard's row where the lift alone is faint on the glass surface.
        boxShadow: active && !disabled ? 'inset 2px 0 0 var(--color-text-primary)' : 'none',
      }}
    >
      {icon && (
        <span style={{ display: 'flex', flexShrink: 0, color: 'var(--color-text-secondary)' }}>{icon}</span>
      )}
      <span style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 12,
            color: 'var(--color-text-primary)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </div>
        {(hint || reason) && (
          <div
            style={{
              fontSize: 10,
              color: 'var(--color-text-secondary)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {reason ?? hint}
          </div>
        )}
      </span>
      {shortcut && (
        <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--color-text-secondary)', flexShrink: 0 }}>
          {shortcut}
        </span>
      )}
      {onToggleFavourite && (
        <button
          type="button"
          aria-label={favourite ? `Remove ${label} from favourites` : `Add ${label} to favourites`}
          aria-pressed={favourite}
          onClick={e => {
            e.stopPropagation()
            onToggleFavourite(id)
          }}
          style={{
            display: 'flex',
            background: 'transparent',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            color: favourite ? 'var(--color-accent)' : 'var(--color-text-secondary)',
            flexShrink: 0,
          }}
        >
          {favourite ? <TbBookmarkFilled size={14} /> : <TbBookmark size={14} />}
        </button>
      )}
    </div>
  )
}
