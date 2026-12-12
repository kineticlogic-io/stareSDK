/**
 * MultiSelect — a dropdown of checkboxes over labelled options (operator-approved 2026-10-01,
 * FGAC #152).
 *
 * The closed control is a button the size of `Select`, summarising the choice ("None", the chosen
 * labels, or "N selected" when they do not fit). Opening it shows the options as checkbox rows in
 * a `Popover` at least as wide as the button, floating over the form below it (portaled, so a
 * scrolling modal body never clips it, and above `Modal`); Escape closes the list and not the
 * modal around it, and a press outside closes it. A `locked` option is shown checked and cannot be
 * changed (a value the user may keep but not add or remove).
 *
 * With `icon` (added 0.2.6 for OpenStare's attribute table column chooser, kineticlogic-io/OpenStare#64)
 * the closed control is instead an `xs` icon `Button` (its `ariaLabel` is the button's label and
 * tooltip), and the list floats below it — aligned to the button's `align` edge — so it can sit in a
 * toolbar without pushing the row open.
 */
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { TbChevronDown } from 'react-icons/tb'
import { Button } from './Button.js'
import { Popover } from './Popover.js'

export interface MultiSelectOption {
  value: string
  label: string
  /** Shown checked and unchangeable. */
  locked?: boolean
}

export interface MultiSelectProps {
  options: MultiSelectOption[]
  value: string[]
  onChange: (value: string[]) => void
  ariaLabel: string
  /** Summary text when nothing is chosen (default "None"). */
  placeholder?: string
  disabled?: boolean
  /** Show the control as an `xs` icon button with this glyph, the list floating below it. */
  icon?: ReactNode
  /** Icon mode: which edge of the button the floating list lines up with (default `left`). */
  align?: 'left' | 'right'
}

/** Beyond this many chosen labels the summary becomes a count. */
const SUMMARY_LIMIT = 3
/** The field's list: above `Modal` (5000), like `InfoTip`, since a form in a modal holds it. */
const LIST_Z = 5100
/** The tallest the field's list grows before it scrolls. */
const LIST_MAX_HEIGHT = 220

const triggerStyle: CSSProperties = {
  height: 28,
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 6,
  padding: '0 8px',
  background: 'var(--color-bg-primary)',
  border: '1px solid var(--color-glass-border)',
  borderRadius: 4,
  color: 'var(--color-text-primary)',
  fontFamily: 'var(--font-sans)',
  fontSize: 12,
  boxSizing: 'border-box',
  cursor: 'pointer',
  textAlign: 'left',
}

/** Icon mode: the list floats below the button, over what is below and above neighbouring chrome. */
const iconPanelStyle: CSSProperties = {
  position: 'absolute',
  top: '100%',
  zIndex: 10,
  minWidth: 200,
  maxWidth: 320,
  marginTop: 4,
  maxHeight: LIST_MAX_HEIGHT,
  overflowY: 'auto',
  background: 'var(--color-bg-secondary)',
  border: '1px solid var(--color-glass-border)',
  borderRadius: 4,
  boxShadow: 'var(--shadow-standard)',
  padding: 'var(--space-xs) 0',
}

const rowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 'var(--space-sm)',
  minHeight: 26,
  padding: '1px var(--space-sm)',
  fontFamily: 'var(--font-sans)',
  fontSize: 12,
  color: 'var(--color-text-primary)',
  cursor: 'pointer',
}

export function MultiSelect({ options, value, onChange, ariaLabel, placeholder = 'None', disabled, icon, align = 'left' }: MultiSelectProps) {
  const [open, setOpen] = useState(false)
  const [fieldWidth, setFieldWidth] = useState(0)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  // Icon mode closes itself; the field's Popover closes on its own outside press.
  useEffect(() => {
    if (!open || !icon) return
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Close the list, not the modal around it.
        e.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointer)
    rootRef.current?.addEventListener('keydown', onKey)
    const root = rootRef.current
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      root?.removeEventListener('keydown', onKey)
    }
  }, [open, icon])

  const chosen = options.filter(o => value.includes(o.value))
  const summary =
    chosen.length === 0
      ? placeholder
      : chosen.length <= SUMMARY_LIMIT
        ? chosen.map(o => o.label).join(', ')
        : `${chosen.length} selected`

  const toggle = (v: string) =>
    onChange(value.includes(v) ? value.filter(x => x !== v) : [...value, v])

  const rows = options.map(o => (
    <label key={o.value} style={{ ...rowStyle, cursor: o.locked ? 'default' : 'pointer' }}>
      <input
        type="checkbox"
        checked={o.locked || value.includes(o.value)}
        disabled={o.locked}
        onChange={() => toggle(o.value)}
      />
      {o.label}
    </label>
  ))

  if (icon) {
    return (
      <div ref={rootRef} style={{ position: 'relative', display: 'inline-flex' }}>
        <Button
          size="xs"
          variant="ghost"
          icon={icon}
          active={open}
          aria-label={ariaLabel}
          title={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => setOpen(o => !o)}
        />
        {open && (
          <div role="listbox" aria-multiselectable="true" aria-label={ariaLabel} style={{ ...iconPanelStyle, [align]: 0 }}>
            {rows}
          </div>
        )}
      </div>
    )
  }

  return (
    <div ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => {
          setFieldWidth(triggerRef.current?.offsetWidth ?? 0)
          setOpen(o => !o)
        }}
        style={{ ...triggerStyle, opacity: disabled ? 0.5 : 1 }}
      >
        <span
          style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            color: chosen.length === 0 ? 'var(--color-text-secondary)' : 'var(--color-text-primary)',
          }}
        >
          {summary}
        </span>
        <TbChevronDown size={12} aria-hidden />
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={triggerRef}
        ariaLabel={ariaLabel}
        gap={4}
        minWidth={fieldWidth}
        maxHeight={LIST_MAX_HEIGHT}
        zIndex={LIST_Z}
        style={{ padding: 'var(--space-xs) 0', background: 'var(--color-bg-secondary)' }}
      >
        <div
          role="listbox"
          aria-multiselectable="true"
          aria-label={ariaLabel}
          onKeyDown={e => {
            if (e.key !== 'Escape') return
            // Close the list, not the modal around it.
            e.stopPropagation()
            setOpen(false)
          }}
        >
          {rows}
        </div>
      </Popover>
    </div>
  )
}
