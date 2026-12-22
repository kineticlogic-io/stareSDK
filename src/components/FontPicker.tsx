/**
 * FontPicker — picks a font from a list that shows each name in its own font. The app loads the
 * fonts; an entry whose font is missing falls back within its own `family` stack.
 */
import { useRef, useState, type KeyboardEvent } from 'react'
import { TbChevronDown } from 'react-icons/tb'
import { Popover } from './Popover.js'
import { pickerTriggerStyle } from '../internal/styles.js'

export interface FontOption {
  value: string
  label: string
  /** The CSS `font-family` stack. */
  family: string
}

export interface FontPickerProps {
  value: string
  options: readonly FontOption[]
  onChange: (value: string) => void
  /** The list opened: where an app loads the fonts it names. */
  onOpen?: () => void
  ariaLabel?: string
  disabled?: boolean
}

/** Up, Down, Home and End move the focus through the options. */
function moveFocus(e: KeyboardEvent<HTMLDivElement>) {
  const options = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]')]
  const at = options.indexOf(e.target as HTMLElement)
  const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: options.length - 1 }[e.key]
  if (to === undefined) return
  e.preventDefault()
  options[Math.min(options.length - 1, Math.max(0, to))].focus()
}

export function FontPicker({ value, options, onChange, onOpen, ariaLabel = 'Font', disabled = false }: FontPickerProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const current = options.find(o => o.value === value)
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${ariaLabel}: ${current?.label ?? value}`}
        disabled={disabled}
        onClick={() => { if (!open) onOpen?.(); setOpen(!open) }}
        style={{ ...pickerTriggerStyle, ...(disabled ? { opacity: 0.4, cursor: 'not-allowed' } : {}) }}
      >
        <span style={{ flex: 1, textAlign: 'left', fontFamily: current?.family, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{current?.label ?? value}</span>
        <TbChevronDown size={14} aria-hidden />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref} ariaLabel={ariaLabel} minWidth={200} maxHeight={320} estimatedHeight={options.length * 32}>
        <div role="listbox" aria-label={ariaLabel} onKeyDown={moveFocus} style={{ padding: 4 }}>
          {options.map(o => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === value}
              onClick={() => { onChange(o.value); setOpen(false) }}
              style={{ display: 'block', width: '100%', height: 32, padding: '0 8px', border: 'none', borderRadius: 4, textAlign: 'left', fontFamily: o.family, fontSize: 14, color: 'var(--color-text-primary)', background: o.value === value ? 'var(--highlight-bg)' : 'none', cursor: 'pointer' }}
            >
              {o.label}
            </button>
          ))}
        </div>
      </Popover>
    </>
  )
}
