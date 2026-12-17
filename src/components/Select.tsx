/**
 * Select — a single-select dropdown over labelled options.
 *
 * A native `<select>` (keyboard and screen-reader behaviour for free) with `FieldSelect`'s metrics,
 * but each option carries a `value` and a separate `label`, so a stored id can be shown by name
 * (a classification level stored as `S`, shown as `SECRET`). `placeholder` renders a leading empty
 * option for "nothing chosen yet"; picking it reports `null`.
 *
 * It also takes the form attributes a `<label htmlFor>` / form needs — `id`, `name`,
 * `required`, `title` — and a React 19 `ref` (for call sites that focus it on mount).
 *
 * `searchable` is the mode for long lists: a text box showing the chosen label, where typing
 * narrows the options (by label or value, ignoring case) in a `TypeaheadPicker` list. Arrow keys
 * move, Enter or a click picks, Escape or a click outside closes it unchanged. At most 200
 * options are listed at once, with a line saying how many matched. `ref` is the native select's
 * only; `autoFocus` works in both modes.
 */
import { useMemo, useState } from 'react'
import type { CSSProperties, KeyboardEvent, Ref } from 'react'
import { TypeaheadPicker } from './TypeaheadPicker.js'
import { typeaheadOptionId, useTypeaheadKeyboard } from './TypeaheadPicker.helpers.js'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps {
  options: SelectOption[]
  value: string | null
  onChange: (value: string | null) => void
  ariaLabel: string
  /** Text of the leading "nothing chosen" option; omit to offer none. */
  placeholder?: string
  disabled?: boolean
  style?: CSSProperties
  /** For a `<label htmlFor>`. */
  id?: string
  name?: string
  required?: boolean
  title?: string
  ref?: Ref<HTMLSelectElement>
  autoFocus?: boolean
  /** A text box that narrows the options as the user types, for long lists. */
  searchable?: boolean
}

/** The most options a searchable Select lists at once. */
const SEARCH_SHOWN = 200

const selectStyle: CSSProperties = {
  height: 28,
  width: '100%',
  padding: '0 8px',
  background: 'var(--color-bg-primary)',
  border: '1px solid var(--color-glass-border)',
  borderRadius: 4,
  color: 'var(--color-text-primary)',
  fontFamily: 'var(--font-sans)',
  fontSize: 12,
  boxSizing: 'border-box',
}

export function Select({
  options,
  value,
  onChange,
  ariaLabel,
  placeholder,
  disabled,
  style,
  id,
  name,
  required,
  title,
  ref,
  autoFocus,
  searchable,
}: SelectProps) {
  if (searchable) {
    return <SearchableSelect {...{ options, value, onChange, ariaLabel, placeholder, disabled, style, id, name, required, title, autoFocus }} />
  }
  return (
    <select
      ref={ref}
      autoFocus={autoFocus}
      id={id}
      name={name}
      required={required}
      title={title}
      value={value ?? ''}
      aria-label={ariaLabel}
      disabled={disabled}
      onChange={e => onChange(e.target.value === '' ? null : e.target.value)}
      style={{ ...selectStyle, ...style }}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map(o => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

/** A searchable option: a real option, or the placeholder's "nothing chosen" (`value` null). */
interface Choice {
  value: string | null
  label: string
  disabled?: boolean
}

/** The choices matching `query`: the placeholder first, then options whose label or value holds it. */
function matching(options: SelectOption[], placeholder: string | undefined, query: string): Choice[] {
  const q = query.trim().toLowerCase()
  const hits = q === '' ? options : options.filter(o => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q))
  return placeholder !== undefined && q === '' ? [{ value: null, label: placeholder }, ...hits] : hits
}

const choiceKey = (c: Choice) => (c.value === null ? '\u0000none' : `v:${c.value}`)

const noteStyle: CSSProperties = {
  padding: 'var(--space-sm) var(--space-md)',
  fontSize: 11,
  color: 'var(--color-text-secondary)',
  fontFamily: 'var(--font-sans)',
}

function SearchableSelect({ options, value, onChange, ariaLabel, placeholder, disabled, style, id, name, required, title, autoFocus }: Omit<SelectProps, 'searchable' | 'ref'>) {
  const [query, setQuery] = useState<string | null>(null)
  const [highlight, setHighlight] = useState(0)
  const open = query !== null
  const chosen = options.find(o => o.value === value)
  const choices = useMemo(() => (open ? matching(options, placeholder, query) : []), [open, options, placeholder, query])
  const shown = choices.slice(0, SEARCH_SHOWN)
  const close = () => setQuery(null)
  const pick = (c: Choice | undefined) => {
    if (!c || c.disabled) return
    close()
    onChange(c.value)
  }
  const onKeyDown = useTypeaheadKeyboard({
    open,
    itemCount: shown.length,
    highlightIndex: highlight,
    onHighlightChange: setHighlight,
    onCommit: () => pick(shown[highlight]),
    onDismiss: close,
  })
  const keyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open && e.key === 'ArrowDown') {
      e.preventDefault()
      setQuery('')
      setHighlight(0)
      return
    }
    onKeyDown(e)
  }
  const active = shown[highlight]
  return (
    <div style={{ position: 'relative', width: style?.width ?? '100%' }}>
      <input
        id={id}
        name={name}
        required={required}
        title={title}
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-autocomplete="list"
        aria-activedescendant={open && active ? typeaheadOptionId(choiceKey(active)) : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        disabled={disabled}
        placeholder={placeholder}
        value={open ? query : chosen?.label ?? ''}
        onFocus={() => { setQuery(''); setHighlight(0) }}
        onChange={e => { setQuery(e.target.value); setHighlight(0) }}
        onBlur={close}
        onKeyDown={keyDown}
        style={{ ...selectStyle, ...style, width: '100%' }}
      />
      <TypeaheadPicker
        open={open}
        items={shown}
        getKey={choiceKey}
        renderRow={c => (
          <span style={{ fontSize: 12, color: c.disabled ? 'var(--color-text-secondary)' : 'var(--color-text-primary)' }}>{c.label}</span>
        )}
        onSelect={pick}
        onDismiss={close}
        highlightIndex={highlight}
        onHighlightChange={setHighlight}
        emptyCopy="No matches"
        ariaLabel={ariaLabel}
        footer={choices.length > shown.length ? (
          <div style={noteStyle}>{`${shown.length.toLocaleString()} of ${choices.length.toLocaleString()} shown. Type to narrow.`}</div>
        ) : undefined}
      />
    </div>
  )
}
