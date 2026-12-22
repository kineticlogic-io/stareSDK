/**
 * ColorPicker — the standard colour input.
 *
 * Controlled like OpacitySlider: `value` (a resolved hex string) and `onChange`. It shows a compact
 * grid of curated swatches, held as literal hex rather than `var()` because map renderers write
 * colours as raw SVG attributes, where `var()` is not a valid value. "Custom" reveals a native
 * `<input type="color">` and a hex field; a valid `#rrggbb` is normalised to lowercase.
 *
 * The popover is portaled to `document.body`, `position: fixed`, placed from the trigger's live
 * rect and kept there while anything scrolls or the window resizes, so no `overflow` ancestor
 * clips it. It sits on the floating-popover tier (4500): above the map and panels, below `Modal`
 * (5000) and the classification banner (9999). It opens below the trigger, right edges aligned, or
 * above it with `placement="top"`, and stays inside the window.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { TbColorPicker, TbCheck } from 'react-icons/tb'
import { Button } from './Button.js'
import { popoverContainer, popoverDivider, popoverLabel } from '../internal/layerRowStyles.js'
import { hostWindow, useHostDocument } from '../internal/hostDocument.js'

/** The floating-popover tier (see the module doc), the popover's width, and its window margin. */
const POPOVER_Z = 4500
const POPOVER_WIDTH = 200
const EDGE = 4

interface ColorPickerProps {
  /** Current value — always a resolved hex string (e.g. `#0faf73`), never a `var()` token. */
  value: string
  /** Called with a normalized lowercase hex string (e.g. `#0faf73`). */
  onChange: (hex: string) => void
  disabled?: boolean
  'aria-label'?: string
  /** Popover open direction — `'bottom'` (default, unchanged) or `'top'` (opens upward; see
   *  module doc). */
  placement?: 'bottom' | 'top'
}

interface Swatch {
  label: string
  hex: string
}

// Resolved ONCE at module load from the stareSDK Design System tokens
// (global.css :root) — literal hex only. Never pass a `var(...)` string to onChange.
const SWATCHES: Swatch[] = [
  { label: 'Brand', hex: '#0faf73' },
  { label: 'Brand hover', hex: '#14c987' },
  { label: 'Brand active', hex: '#0b8c5c' },
  { label: 'Critical', hex: '#e03c3c' },
  { label: 'Warning', hex: '#f5a623' },
  { label: 'Success', hex: '#1db954' },
  { label: 'Info', hex: '#3b82f6' },
  { label: 'Intel cyan', hex: '#1fcfe8' },
  { label: 'Intel purple', hex: '#7c5cfa' },
  { label: 'Intel lime', hex: '#9fe870' },
  { label: 'Intel heat', hex: '#ff6a3d' },
  { label: 'Text primary', hex: '#e8eef5' },
  { label: 'Text secondary', hex: '#93a4b8' },
  { label: 'Text muted', hex: '#6e7f93' },
  { label: 'Surface elevated', hex: '#11161d' },
  { label: 'Surface layer 2', hex: '#1b2430' },
]

const HEX_RE = /^#([0-9a-f]{6})$/i

/** Validate + normalize free-typed hex text. Returns null (never emits) for invalid input. */
function normalizeHex(input: string): string | null {
  const trimmed = input.trim()
  const candidate = trimmed.startsWith('#') ? trimmed : `#${trimmed}`
  return HEX_RE.test(candidate) ? candidate.toLowerCase() : null
}

/** Perceptual luminance check — decides whether a checkmark on a swatch should be dark or light. */
function isLightHex(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 > 150
}

/** The trigger's rect while the popover is open, kept current through scrolls and resizes. */
function useTriggerAnchor(open: boolean, ref: RefObject<HTMLDivElement | null>): DOMRect | null {
  const doc = useHostDocument()
  const win = hostWindow(doc)
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  useLayoutEffect(() => {
    if (!open) return
    const place = () => setAnchor(ref.current?.getBoundingClientRect() ?? null)
    place()
    win.addEventListener('scroll', place, true)
    win.addEventListener('resize', place)
    return () => {
      win.removeEventListener('scroll', place, true)
      win.removeEventListener('resize', place)
    }
  }, [open, ref, win])
  return anchor
}

function SwatchGrid({ value, onChoose }: { value: string; onChoose: (hex: string) => void }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(6, 1fr)',
        gap: 4,
        marginBottom: 8,
      }}
    >
      {SWATCHES.map(s => {
        const selected = s.hex.toLowerCase() === value.toLowerCase()
        return (
          <Button
            key={s.hex}
            size="xs"
            variant="ghost"
            icon={
              selected ? (
                <TbCheck color={isLightHex(s.hex) ? '#0b0f14' : '#ffffff'} />
              ) : undefined
            }
            aria-label={s.label}
            title={s.label}
            onClick={() => onChoose(s.hex)}
            style={{
              width: 24,
              height: 24,
              background: s.hex,
              border: selected
                ? '2px solid var(--color-accent)'
                : '1px solid var(--color-glass-border)',
            }}
          />
        )
      })}
    </div>
  )
}

/** The "Custom" toggle with a native colour input and a hex field. */
function CustomColor({ value, validValue, onChange }: { value: string; validValue: string; onChange: (hex: string) => void }) {
  const [customOpen, setCustomOpen] = useState(false)
  const [hexInput, setHexInput] = useState(value)
  // Follow the controlled value when the parent changes it (a reset to default, for example).
  useEffect(() => {
    setHexInput(value)
  }, [value])
  const commit = (raw: string) => {
    const normalized = normalizeHex(raw)
    if (normalized) onChange(normalized)
  }
  return (
    <div style={{ marginTop: 8 }}>
      <Button
        size="sm"
        variant="ghost"
        fullWidth
        icon={<TbColorPicker />}
        onClick={() => setCustomOpen(v => !v)}
      >
        Custom
      </Button>

      {customOpen && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
          <input
            type="color"
            aria-label="Custom color picker"
            value={validValue}
            onChange={e => {
              setHexInput(e.target.value)
              onChange(e.target.value.toLowerCase())
            }}
            style={{
              width: 28,
              height: 28,
              padding: 0,
              border: '1px solid var(--color-glass-border)',
              borderRadius: 4,
              background: 'none',
              cursor: 'pointer',
            }}
          />
          <input
            type="text"
            value={hexInput}
            aria-label="Custom hex value"
            placeholder="#rrggbb"
            onChange={e => setHexInput(e.target.value)}
            onBlur={e => commit(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') commit((e.target as HTMLInputElement).value)
            }}
            style={{
              flex: 1,
              minWidth: 0,
              height: 28,
              padding: '0 6px',
              background: 'var(--color-bg-primary)',
              border: '1px solid var(--color-glass-border)',
              borderRadius: 4,
              color: 'var(--color-text-primary)',
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
            }}
          />
        </div>
      )}
    </div>
  )
}

export function ColorPicker({
  value,
  onChange,
  disabled = false,
  'aria-label': ariaLabel = 'Color',
  placement = 'bottom',
}: ColorPickerProps) {
  const doc = useHostDocument()
  const win = hostWindow(doc)
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const anchor = useTriggerAnchor(open, containerRef)
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    doc.addEventListener('keydown', handler)
    return () => doc.removeEventListener('keydown', handler)
  }, [open, doc])

  function selectSwatch(hex: string) {
    onChange(hex)
    setOpen(false)
  }

  const validValue = HEX_RE.test(value) ? value : '#000000'

  return (
    <div
      ref={containerRef}
      // The trigger Button's `xs` height, so a stretching flex row cannot make the wrapper taller
      // than its sibling buttons.
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', height: 28 }}
    >
      <Button
        size="xs"
        variant="ghost"
        disabled={disabled}
        aria-label={ariaLabel}
        title={value}
        onClick={() => setOpen(v => !v)}
        style={{ background: validValue, border: '1px solid var(--color-glass-border)' }}
      />

      {open && !disabled && anchor && createPortal(
        <>
          <div
            style={{ position: 'fixed', inset: 0, zIndex: POPOVER_Z - 1 }}
            onClick={() => setOpen(false)}
          />
          <div
            data-color-picker-popover=""
            style={{
              ...popoverContainer,
              position: 'fixed',
              zIndex: POPOVER_Z,
              padding: 'var(--space-sm)',
              width: POPOVER_WIDTH,
              left: Math.max(EDGE, Math.min(anchor.right - POPOVER_WIDTH, win.innerWidth - POPOVER_WIDTH - EDGE)),
              right: 'auto',
              ...(placement === 'top'
                ? { top: 'auto', bottom: win.innerHeight - anchor.top + 2 }
                : { top: anchor.bottom + 2 }),
            }}
          >
            <div style={popoverLabel}>Swatches</div>
            <SwatchGrid value={value} onChoose={selectSwatch} />

            <div style={popoverDivider} />

            <CustomColor value={value} validValue={validValue} onChange={onChange} />
          </div>
        </>,
        doc.body,
      )}
    </div>
  )
}
