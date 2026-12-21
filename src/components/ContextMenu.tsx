import { createContext, useContext, useEffect, useRef } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode, RefObject } from 'react'
import { hostWindow, useHostDocument } from '../internal/hostDocument.js'

/**
 * ContextMenu — the shared presentational shell for right-click menus.
 *
 * Provides fixed-position placement that flips at the viewport edges and allows for a docked left
 * panel, glass design tokens, an optional uppercase section header, close on Escape or an outside
 * click, and keyboard navigation. Callers own the items and what they do; compose them with
 * {@link ContextMenuItem}.
 *
 * Keyboard: the first enabled item takes focus when the menu opens; ArrowDown/ArrowUp move between
 * enabled items (wrapping), Home/End jump to the first/last; Enter or Space activates the focused
 * item; Escape and Tab close the menu. When the menu closes while focus is in it (or nowhere),
 * focus returns to the element that had it when the menu opened — never when an item has moved
 * focus elsewhere on purpose (e.g. into a dialog it opened). Disabled items are skipped.
 *
 * Size: `sm` is the compact menu — 10px text, tight rows, as wide as its content — for a map's
 * one-line menus. `md` (default) is the roomier menu with 36px rows.
 */
export type ContextMenuSize = 'md' | 'sm'

/** The menu's size, read by its {@link ContextMenuItem}s. */
const ContextMenuSizeContext = createContext<ContextMenuSize>('md')

export interface ContextMenuProps {
  /** Viewport-relative click x (e.g. `MouseEvent.clientX`). */
  x: number
  /** Viewport-relative click y (e.g. `MouseEvent.clientY`). */
  y: number
  onClose: () => void
  /** Accessible name for the `role="menu"` container. */
  ariaLabel: string
  /** Optional uppercase section header rendered above the items. */
  header?: ReactNode
  children: ReactNode
  /** Estimated menu width, used only for the viewport edge-flip math. Default 240. */
  width?: number
  /** Estimated menu height, used only for the viewport edge-flip math. Default 300. */
  estimatedHeight?: number
  /** `sm` is the compact menu (10px text, tight rows, as wide as its content). Default `md`. */
  size?: ContextMenuSize
}

type MenuRef = RefObject<HTMLDivElement | null>

/** Focus the first enabled item on open; give focus back to the opener on close. */
function useMenuFocus(ref: MenuRef) {
  const doc = useHostDocument()
  useEffect(() => {
    const opener = doc.activeElement instanceof HTMLElement ? doc.activeElement : null
    const menu = ref.current
    enabledItems(menu)[0]?.focus()
    return () => {
      const active = doc.activeElement
      const focusWasInMenu = !active || active === doc.body || (menu?.contains(active) ?? false)
      if (focusWasInMenu && opener && opener.isConnected) opener.focus()
    }
  }, [ref, doc])
}

/** Close on Escape, Tab out of the menu, or a mousedown outside it. */
function useMenuDismiss(ref: MenuRef, onClose: () => void) {
  const doc = useHostDocument()
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' || (e.key === 'Tab' && ref.current?.contains(doc.activeElement))) {
        if (e.key === 'Tab') e.preventDefault()
        onClose()
      }
    }
    function onMouseDown(e: MouseEvent) {
      if (ref.current && ref.current.contains(e.target as Node)) return
      // A click inside the menu can open a portaled overlay (a Modal confirm dialog) whose
      // backdrop covers the viewport; a mousedown on that overlay is not outside the menu. The
      // target may be a text node, so resolve to the nearest Element before calling closest().
      const targetEl = e.target instanceof Element ? e.target : (e.target as Node | null)?.parentElement ?? null
      if (targetEl?.closest?.('[data-portal-overlay]')) return
      onClose()
    }
    doc.addEventListener('keydown', onKeyDown)
    doc.addEventListener('mousedown', onMouseDown)
    return () => {
      doc.removeEventListener('keydown', onKeyDown)
      doc.removeEventListener('mousedown', onMouseDown)
    }
  }, [ref, onClose, doc])
}

/** Arrow, Home/End, Enter and Space navigation between the menu's enabled items. */
function onMenuKeyDown(e: ReactKeyboardEvent<HTMLDivElement>, menu: HTMLElement | null) {
  const items = enabledItems(menu)
  if (items.length === 0) return
  const at = items.indexOf(document.activeElement as HTMLElement)
  let next: HTMLElement | undefined
  if (e.key === 'ArrowDown') next = items[(at + 1) % items.length]
  else if (e.key === 'ArrowUp') next = items[(at - 1 + items.length) % items.length]
  else if (e.key === 'Home') next = items[0]
  else if (e.key === 'End') next = items[items.length - 1]
  else if ((e.key === 'Enter' || e.key === ' ') && at >= 0) {
    e.preventDefault()
    items[at].click()
    return
  }
  if (next) {
    e.preventDefault()
    next.focus()
  }
}

function MenuHeader({ sm, children }: { sm: boolean; children: ReactNode }) {
  return (
    <div
      style={{
        padding: sm ? '3px 10px 4px' : '4px 12px 6px',
        fontSize: 9,
        fontWeight: 600,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: 'var(--color-text-secondary)',
        borderBottom: '1px solid var(--color-glass-border)',
        marginBottom: 2,
      }}
    >
      {children}
    </div>
  )
}

export function ContextMenu({
  x,
  y,
  onClose,
  ariaLabel,
  header,
  children,
  width = 240,
  estimatedHeight = 300,
  size = 'md',
}: ContextMenuProps) {
  const doc = useHostDocument()
  const win = hostWindow(doc)
  const sm = size === 'sm'
  const menuRef = useRef<HTMLDivElement>(null)

  useMenuFocus(menuRef)
  useMenuDismiss(menuRef, onClose)

  // Viewport edge flip — keep menu inside window
  const vpW = win.innerWidth
  const vpH = win.innerHeight
  const left = x + width > vpW ? x - width : x
  const top = y + estimatedHeight > vpH ? y - estimatedHeight : y

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={ariaLabel}
      aria-orientation="vertical"
      onKeyDown={(e) => onMenuKeyDown(e, menuRef.current)}
      style={{
        position: 'fixed',
        // Inside a host container inset by --dock-left-width when a left panel docks. The edge
        // flip above stays viewport-based; only the final left is offset.
        left: `calc(${left}px - var(--dock-left-width, 0px))`,
        top,
        // An in-page control: below Modal (5000) and the ClassificationBanner (9999), so a
        // confirm dialog the menu opened renders over it while the menu stays mounted.
        zIndex: 4900,
        // A compact menu is as wide as its content; `width` then only feeds the edge flip.
        minWidth: sm ? 'max-content' : width,
        background: 'var(--color-glass-bg)',
        border: '1px solid var(--color-glass-border)',
        borderRadius: 4,
        fontFamily: 'var(--font-sans)',
        padding: sm ? '3px 0' : 'var(--space-xs) 0',
        opacity: 1,
      }}
    >
      {header != null && <MenuHeader sm={sm}>{header}</MenuHeader>}
      <ContextMenuSizeContext.Provider value={size}>{children}</ContextMenuSizeContext.Provider>
    </div>
  )
}

/** The menu's enabled `role="menuitem"` elements, in order. */
function enabledItems(menu: HTMLElement | null): HTMLElement[] {
  if (!menu) return []
  return Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]')).filter(
    (el) => !(el as HTMLButtonElement).disabled && el.getAttribute('aria-disabled') !== 'true',
  )
}

export interface ContextMenuItemProps {
  onClick: () => void
  ariaLabel?: string
  disabled?: boolean
  /** Renders content in `var(--color-destructive)` with a matching hover accent, for a destructive action. */
  danger?: boolean
  children: ReactNode
}

/** A single `role="menuitem"` row for {@link ContextMenu}. */
export function ContextMenuItem({ onClick, ariaLabel, disabled = false, danger = false, children }: ContextMenuItemProps) {
  const sm = useContext(ContextMenuSizeContext) === 'sm'
  const highlight = (el: HTMLButtonElement, on: boolean) => {
    if (disabled && on) return
    el.style.background = on ? 'var(--highlight-bg)' : 'transparent'
    el.style.borderLeftColor = on ? (danger ? 'var(--color-destructive)' : 'var(--color-text-primary)') : 'transparent'
  }
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      style={{
        display: 'block',
        width: '100%',
        padding: sm ? '3px 10px' : '8px 12px',
        background: 'transparent',
        border: 'none',
        borderLeft: '2px solid transparent',
        textAlign: 'left',
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontFamily: 'var(--font-sans)',
        fontSize: sm ? 10 : 12,
        whiteSpace: sm ? 'nowrap' : undefined,
        color: danger ? 'var(--color-destructive)' : 'var(--color-text-primary)',
        opacity: disabled ? 0.6 : 1,
        minHeight: sm ? undefined : 36,
        position: 'relative',
        outline: 'none',
      }}
      // Hover and keyboard focus look the same: the lift plus a left rail (text colour, or red for danger).
      onMouseEnter={e => highlight(e.currentTarget, true)}
      onMouseLeave={e => highlight(e.currentTarget, false)}
      onFocus={e => highlight(e.currentTarget, true)}
      onBlur={e => highlight(e.currentTarget, false)}
    >
      {children}
    </button>
  )
}
