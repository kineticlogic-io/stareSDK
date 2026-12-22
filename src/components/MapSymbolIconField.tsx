/** The symbol editor's Icon field: the layer's icon, opening the catalog under it with a search box. */
import { useRef, useState } from 'react'
import { TbChevronDown } from 'react-icons/tb'
import { Button } from './Button.js'
import { Input } from './Input.js'
import type { MapSymbolIcon } from './MapSymbol.helpers.js'
import { Popover } from './Popover.js'
import { pickerTriggerStyle } from '../internal/styles.js'

/** The icons whose label or category has the text, in the catalog's order, by category. */
function matches(icons: readonly MapSymbolIcon[], query: string): Map<string, MapSymbolIcon[]> {
  const q = query.trim().toLowerCase()
  const groups = new Map<string, MapSymbolIcon[]>()
  for (const icon of icons) {
    if (!icon.label.toLowerCase().includes(q) && !icon.category.toLowerCase().includes(q)) continue
    groups.set(icon.category, [...(groups.get(icon.category) ?? []), icon])
  }
  return groups
}

/** The catalog under a search box, the chosen icon marked. */
export function MapSymbolIconList({ value, icons, onPick }: { value: string | null; icons: readonly MapSymbolIcon[]; onPick: (name: string) => void }) {
  const [query, setQuery] = useState('')
  const groups = [...matches(icons, query)]
  return (
    <div style={{ padding: 'var(--space-sm)' }}>
      <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search icons" aria-label="Search icons" style={{ width: '100%', height: 30, fontSize: 12 }} />
      <div style={{ height: 270, overflowY: 'auto', marginTop: 'var(--space-sm)' }}>
        {groups.length === 0 && <div style={{ padding: 'var(--space-sm) 4px', fontSize: 12, color: 'var(--color-text-secondary)' }}>No icons match</div>}
        {groups.map(([category, list]) => (
          <div key={category} role="group" aria-label={category} style={{ marginBottom: 'var(--space-sm)' }}>
            <div style={{ margin: 4, fontSize: 11, color: 'var(--color-text-secondary)' }}>{category}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2 }}>
              {list.map(({ name, label, Icon }) => (
                <Button key={name} size="xs" variant="ghost" active={name === value} aria-pressed={name === value} aria-label={label} title={label} icon={<Icon size={18} />} onClick={() => onPick(name)} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function MapSymbolIconField({ value, icons, onPick }: { value: string; icons: readonly MapSymbolIcon[]; onPick: (name: string) => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const current = icons.find(i => i.name === value)
  return (
    <>
      <button ref={ref} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={`Icon: ${current?.label ?? value}`} onClick={() => setOpen(o => !o)} style={pickerTriggerStyle}>
        {current && <current.Icon size={16} />}
        <span style={{ flex: 1, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{current?.label ?? value}</span>
        <TbChevronDown size={14} aria-hidden />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref} ariaLabel="Choose an icon" minWidth={300} maxWidth={300} estimatedHeight={330}>
        <MapSymbolIconList value={value} icons={icons} onPick={name => { onPick(name); setOpen(false) }} />
      </Popover>
    </>
  )
}
