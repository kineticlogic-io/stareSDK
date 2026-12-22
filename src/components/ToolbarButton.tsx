import { useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { TbChevronDown, TbX } from 'react-icons/tb'
import { HEADER_CONTROL_HEIGHT, headerControlStyle } from './headerControls.js'

/** `header`: a page-header control, 34px on the glass surface. `row`: a 24px ghost button in a
 *  `Toolbar` row. */
export type ToolbarButtonSize = 'header' | 'row'

/** The height of a `row` button, and of a `ToolbarChip`. */
export const TOOLBAR_ROW_CONTROL_HEIGHT = 24

/** The height of a `Toolbar` row. */
export const TOOLBAR_HEIGHT = 32

export interface ToolbarButtonProps {
  ref?: Ref<HTMLButtonElement>
  size: ToolbarButtonSize
  icon: ReactNode
  /** The visible text, and the accessible name and tooltip. */
  label: string
  /** Icon only: a square button that keeps `label` as its name and tooltip. */
  iconOnly?: boolean
  /** A toggle's state, as `aria-pressed`: on shows the highlight lift. */
  pressed?: boolean
  /** The popover it opens. Open shows the highlight lift; a labelled button gains a chevron. */
  menu?: { haspopup: 'menu' | 'dialog'; open: boolean }
  disabled?: boolean
  /** The tooltip, when it should say more than `label` (a disabled button's reason). */
  title?: string
  onClick: () => void
  /** Drawn over the button (a count). */
  children?: ReactNode
}

const SIZES: Record<ToolbarButtonSize, CSSProperties> = {
  header: headerControlStyle,
  row: {
    display: 'flex',
    alignItems: 'center',
    height: TOOLBAR_ROW_CONTROL_HEIGHT,
    boxSizing: 'border-box',
    padding: '0 var(--space-sm)',
    borderRadius: 'var(--radius-sm)',
    background: 'transparent',
    border: '1px solid transparent',
    fontFamily: 'var(--font-sans)',
    fontSize: 11,
    color: 'var(--color-text-primary)',
  },
}

/**
 * The one button for page headers and toolbar rows: an icon and a label, or an icon alone, that
 * toggles a pane or opens a popover. Pressed or open is the opaque `--highlight-bg` lift with a
 * `--highlight-fg` label and an accent icon; hover raises the glass surface. Header and row share
 * the look and differ only in size.
 */
export function ToolbarButton({ ref, size, icon, label, iconOnly = false, pressed, menu, disabled = false, title, onClick, children }: ToolbarButtonProps) {
  const [hovered, setHovered] = useState(false)
  const lifted = !!pressed || !!menu?.open
  const base = SIZES[size]
  const square = size === 'header' ? HEADER_CONTROL_HEIGHT : TOOLBAR_ROW_CONTROL_HEIGHT
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={label}
      aria-pressed={pressed}
      aria-haspopup={menu?.haspopup}
      aria-expanded={menu?.open}
      title={title ?? label}
      disabled={disabled}
      style={{
        ...base,
        position: 'relative',
        flexShrink: 0,
        gap: 6,
        whiteSpace: 'nowrap',
        fontWeight: 600,
        letterSpacing: '0.02em',
        ...(iconOnly ? { width: square, padding: 0, justifyContent: 'center' } : {}),
        background: lifted ? 'var(--highlight-bg)' : hovered && !disabled ? 'var(--color-glass-bg)' : base.background,
        border: lifted || (hovered && !disabled) ? '1px solid var(--color-glass-border)' : base.border,
        color: lifted ? 'var(--highlight-fg)' : 'var(--color-text-primary)',
        opacity: disabled ? 0.45 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
        pointerEvents: 'auto',
      }}
    >
      <span aria-hidden style={{ display: 'flex', color: lifted || (hovered && !disabled) ? 'var(--color-accent)' : 'var(--color-text-secondary)' }}>{icon}</span>
      {!iconOnly && <span>{label}</span>}
      {!iconOnly && menu && <TbChevronDown aria-hidden size={12} style={{ color: 'var(--color-text-secondary)' }} />}
      {children}
    </button>
  )
}

export interface ToolbarChipProps {
  icon: ReactNode
  label: string
  /** Closes what the chip stands for; its button is named "Close <label>". */
  onClose: () => void
}

/** An open tool in a `Toolbar` row: its icon and name on the highlight lift, with a close button. */
export function ToolbarChip({ icon, label, onClose }: ToolbarChipProps) {
  const close = `Close ${label}`
  return (
    <div
      role="status"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        height: TOOLBAR_ROW_CONTROL_HEIGHT,
        boxSizing: 'border-box',
        padding: '0 2px 0 var(--space-sm)',
        flexShrink: 0,
        whiteSpace: 'nowrap',
        borderRadius: 'var(--radius-sm)',
        background: 'var(--highlight-bg)',
        border: '1px solid var(--color-glass-border)',
        fontFamily: 'var(--font-sans)',
        fontSize: 11,
        fontWeight: 600,
        letterSpacing: '0.02em',
        color: 'var(--highlight-fg)',
      }}
    >
      <span aria-hidden style={{ display: 'flex', color: 'var(--color-accent)' }}>{icon}</span>
      {label}
      <button
        type="button"
        onClick={onClose}
        aria-label={close}
        title={close}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 18, height: 18, padding: 0, border: 'none', borderRadius: 'var(--radius-sm)', background: 'transparent', color: 'var(--color-text-secondary)', cursor: 'pointer' }}
      >
        <TbX size={12} />
      </button>
    </div>
  )
}

export interface ToolbarProps {
  'aria-label': string
  /** Leading controls: the panes and tools. */
  start: ReactNode
  /** Trailing controls: actions on the whole view. */
  end?: ReactNode
}

/** A 32px row under the page header holding `ToolbarButton`s (size `row`) and `ToolbarChip`s. */
export function Toolbar({ 'aria-label': ariaLabel, start, end }: ToolbarProps) {
  const group: CSSProperties = { display: 'flex', alignItems: 'center', gap: 2, minWidth: 0 }
  return (
    <div
      role="toolbar"
      aria-label={ariaLabel}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 'var(--space-sm)',
        height: TOOLBAR_HEIGHT,
        flexShrink: 0,
        boxSizing: 'border-box',
        padding: '0 var(--space-sm)',
        background: 'var(--color-bg-secondary)',
        borderBottom: '1px solid var(--color-glass-border)',
      }}
    >
      <div style={group}>{start}</div>
      {end && <div style={group}>{end}</div>}
    </div>
  )
}
