/**
 * KebabMenu — a row's or a page's ⋮ actions menu: a ghost icon button that opens a `Popover` menu
 * anchored to it. A plain list of actions is `items`: each shows only when `allowed` (never an
 * inert entry), and nothing renders when none is. A menu with other content renders it from
 * `children`, calling `close` when an item is chosen. Clicks and presses on the button never reach
 * the row it sits in.
 *
 * Open state is the menu's own, or the caller's (`open` with `onOpenChange`) when something else
 * depends on it, such as data the menu shows only while it is open.
 */
import { useRef, useState, type ReactNode, type SyntheticEvent } from 'react'
import { TbDotsVertical } from 'react-icons/tb'
import { Button } from './Button.js'
import { Popover } from './Popover.js'
import { PopoverMenuButton } from './PopoverMenuButton.js'

/** The menu's width bounds by default: narrow enough for a list row, wide enough for a long label. */
export const KEBAB_MENU_WIDTH = { minWidth: 88, maxWidth: 266 } as const

export interface KebabMenuItem {
  label: string
  icon?: ReactNode
  onSelect: () => void
  /** Offered only when true. Default true. */
  allowed?: boolean
  /** A destructive action (Delete), in the destructive colour. */
  danger?: boolean
  /** Shown but not choosable right now. */
  disabled?: boolean
  /** The item's tooltip, e.g. its keyboard shortcut. */
  title?: string
}

export interface KebabMenuProps {
  /** The button's accessible name, e.g. "Layer options". */
  label: string
  /** The menu's accessible name, e.g. "Layer menu". */
  menuLabel: string
  /** A plain list of actions. */
  items?: KebabMenuItem[]
  /** Any other menu content; call `close` when an item is chosen. */
  children?: (close: () => void) => ReactNode
  /** Controlled open state, with `onOpenChange`. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Which edge of the button the menu lines up with. */
  align?: 'start' | 'end'
  minWidth?: number
  maxWidth?: number
  /** A class on the button, e.g. to show it only while its row is hovered. */
  className?: string
  /** A class on the menu, e.g. so an outside-click handler can recognise a press inside it. */
  menuClassName?: string
}

const stop = (e: SyntheticEvent) => e.stopPropagation()

export function KebabMenu({
  label,
  menuLabel,
  items,
  children,
  open: openProp,
  onOpenChange,
  align,
  minWidth = KEBAB_MENU_WIDTH.minWidth,
  maxWidth = KEBAB_MENU_WIDTH.maxWidth,
  className,
  menuClassName,
}: KebabMenuProps) {
  const [ownOpen, setOwnOpen] = useState(false)
  const anchor = useRef<HTMLDivElement>(null)
  const open = openProp ?? ownOpen
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOwnOpen(next)
    onOpenChange?.(next)
  }
  const close = () => setOpen(false)
  const allowed = items?.filter((item) => item.allowed !== false)
  if (allowed && allowed.length === 0) return null

  return (
    <div ref={anchor} style={{ position: 'relative' }} onPointerDown={stop} onMouseDown={stop} onClick={stop}>
      <Button
        size="xs"
        variant="ghost"
        icon={<TbDotsVertical />}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Options"
        active={open}
        className={className}
        data-open={open}
        onClick={() => setOpen(!open)}
      />
      <Popover open={open} onClose={close} anchorRef={anchor} ariaLabel={menuLabel} role="menu" align={align} minWidth={minWidth} maxWidth={maxWidth} className={menuClassName}>
        {allowed?.map((item) => (
          <PopoverMenuButton
            key={item.label}
            role="menuitem"
            icon={item.icon}
            disabled={item.disabled}
            title={item.title}
            style={item.danger ? { color: 'var(--color-destructive)' } : undefined}
            onClick={() => { close(); item.onSelect() }}
          >
            {item.label}
          </PopoverMenuButton>
        ))}
        {children?.(close)}
      </Popover>
    </div>
  )
}
