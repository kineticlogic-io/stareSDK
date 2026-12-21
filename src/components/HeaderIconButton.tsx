import { useState, type ReactNode, type Ref } from 'react'
import { HEADER_CONTROL_HEIGHT, headerControlStyle } from './headerControls.js'

export interface HeaderIconButtonProps {
  ref?: Ref<HTMLButtonElement>
  /** Accessible name and tooltip. */
  label: string
  /** Whether the popover it opens is showing. */
  open: boolean
  /** The popover's role. */
  haspopup: 'menu' | 'dialog'
  onClick: () => void
  /** The icon, and anything drawn over it (a count). */
  children: ReactNode
}

/**
 * The header's square icon control that opens a popover (the app launcher, notifications): the
 * shared header-control height, glass surface, an accent border and icon while hovered, and the
 * `--highlight-bg` lift with a `--highlight-fg` icon while open.
 */
export function HeaderIconButton({ ref, label, open, haspopup, onClick, children }: HeaderIconButtonProps) {
  const [hovered, setHovered] = useState(false)
  const active = open || hovered
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={label}
      aria-haspopup={haspopup}
      aria-expanded={open}
      title={label}
      style={{
        ...headerControlStyle,
        position: 'relative',
        width: HEADER_CONTROL_HEIGHT,
        padding: 0,
        justifyContent: 'center',
        background: open ? 'var(--highlight-bg)' : 'var(--color-glass-bg)',
        border: `1px solid ${hovered && !open ? 'var(--color-accent)' : 'var(--color-glass-border)'}`,
        color: open ? 'var(--highlight-fg)' : active ? 'var(--color-accent)' : 'var(--color-text-primary)',
        cursor: 'pointer',
        pointerEvents: 'auto',
        transition: 'border-color 0.15s, color 0.15s',
      }}
    >
      {children}
    </button>
  )
}
