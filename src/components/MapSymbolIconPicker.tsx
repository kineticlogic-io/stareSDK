/**
 * MapSymbolIconPicker — a square button that shows an icon of the catalog and opens the catalog to
 * change it, for a list that gives each value its own icon.
 */
import { useRef, useState } from 'react'
import { TbDots } from 'react-icons/tb'
import { Button } from './Button.js'
import type { MapSymbolIcon } from './MapSymbol.helpers.js'
import { MapSymbolIconList } from './MapSymbolIconField.js'
import { Popover } from './Popover.js'

export interface MapSymbolIconPickerProps {
  /** The icon's name, or `null` when none is chosen. */
  value: string | null
  icons: readonly MapSymbolIcon[]
  onChange: (name: string | null) => void
  /** What the icon stands for, read out with the icon's label. */
  ariaLabel: string
  /** The choice of no icon, listed above the catalog. */
  noneLabel: string
}

export function MapSymbolIconPicker({ value, icons, onChange, ariaLabel, noneLabel }: MapSymbolIconPickerProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const current = icons.find(i => i.name === value)
  const label = current?.label ?? noneLabel
  const pick = (name: string | null) => { onChange(name); setOpen(false) }
  return (
    <>
      <Button
        ref={ref}
        size="xs"
        variant="ghost"
        active={open}
        icon={current ? <current.Icon size={18} /> : <TbDots size={18} />}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${ariaLabel}: ${label}`}
        title={label}
        onClick={() => setOpen(o => !o)}
      />
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref} ariaLabel="Choose an icon" minWidth={300} maxWidth={300} estimatedHeight={370}>
        <div style={{ padding: 'var(--space-sm) var(--space-sm) 0' }}>
          <Button size="sm" variant="ghost" fullWidth active={!current} aria-pressed={!current} icon={<TbDots />} onClick={() => pick(null)}>{noneLabel}</Button>
        </div>
        <MapSymbolIconList value={value} icons={icons} onPick={pick} />
      </Popover>
    </>
  )
}
