/**
 * CollapsibleSectionHeader — the header row of a collapsible section inside a panel (an
 * inspector's Image Summary, its Full Metadata tree): a 32px bar with a rotating chevron, an
 * uppercase label and optional trailing controls. The caller owns `expanded` and renders the
 * section's content. Compare `CollapsiblePanel` (a whole glass panel) and `Disclosure` (an inline
 * expander with its own content).
 */
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import { TbChevronRight } from 'react-icons/tb'

// A fixed height keeps every header the same size whatever `trailing` content a caller passes.
const HEADER_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 'var(--space-sm)',
  height: 32,
  boxSizing: 'border-box',
  padding: '0 var(--space-md)',
  background: 'var(--color-bg-secondary)',
  borderBottom: '1px solid var(--color-glass-border)',
}

// The toggle is a real `<button>` beside `trailing`, never around it, so no control nests in
// another. `flex: 1` makes the whole label area the toggle.
const TOGGLE_BUTTON_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 'var(--space-sm)',
  flex: 1,
  minWidth: 0,
  height: '100%',
  padding: 0,
  margin: 0,
  border: 'none',
  background: 'none',
  font: 'inherit',
  color: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  userSelect: 'none',
}

const CHEVRON_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  color: 'var(--color-text-secondary)',
  fontSize: 12,
  // Compositor-safe: transform only.
  transition: 'transform 0.12s ease',
}

const LABEL_STYLE: CSSProperties = {
  flex: 1,
  fontFamily: 'var(--font-sans)',
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'var(--color-text-secondary)',
}

const TRAILING_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
}

/**
 * A section header row toggling `expanded`: a chevron and an uppercase label in a real
 * `<button>`, and optional `trailing` controls (an Export button) beside it that stay reachable
 * whether the section is open or not.
 */
export function CollapsibleSectionHeader({
  label,
  expanded,
  onToggle,
  trailing,
}: {
  label: string
  expanded: boolean
  onToggle: () => void
  trailing?: ReactNode
}) {
  // Enter and Space toggle once per press, even where a test environment does not synthesise the
  // button's click.
  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onToggle()
    }
  }

  return (
    <div style={HEADER_STYLE}>
      <button
        type="button"
        aria-expanded={expanded}
        aria-label={label}
        onClick={onToggle}
        onKeyDown={onKeyDown}
        style={TOGGLE_BUTTON_STYLE}
      >
        <span
          aria-hidden
          style={{ ...CHEVRON_STYLE, transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)' }}
        >
          <TbChevronRight />
        </span>
        <span style={LABEL_STYLE}>{label}</span>
      </button>
      {trailing !== undefined && <div style={TRAILING_STYLE}>{trailing}</div>}
    </div>
  )
}
