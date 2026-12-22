/**
 * MapSymbolEditor — the dialog that edits a layered map symbol.
 *
 * On the left the symbol, large: press a layer to select it, drag it to move it, drag a corner to
 * resize it, drag the knob to turn it. On the right the layers, top first, and the selected
 * layer's settings, which hold every value the canvas changes, so nothing needs a pointer.
 *
 * It edits a draft: `onApply` hands the symbol over, `onClose` drops it. With `onSaveFavorite` the
 * title bar has a star, filled while the draft matches one of `favorites`.
 */
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { TbCopy, TbEye, TbEyeOff, TbPhoto, TbPlus, TbShape, TbStar, TbStarFilled, TbTrash } from 'react-icons/tb'
import { Button } from './Button.js'
import { Checkbox } from './Checkbox.js'
import { ColorPicker } from './ColorPicker.js'
import { Flyout } from './Flyout.js'
import { InfoTip } from './InfoTip.js'
import { Input } from './Input.js'
import { MapSymbolCanvas } from './MapSymbolCanvas.js'
import { MapSymbolIconField } from './MapSymbolIconField.js'
import { MapSymbolPreview } from './MapSymbolPreview.js'
import {
  MAP_SYMBOL_LIMITS, MAP_SYMBOL_SHAPES, copyMapSymbolLayer, mapSymbolLayerLabel, newMapSymbolIcon, newMapSymbolShape, sameMapSymbol,
  type MapSymbolFavorite, type MapSymbolIcon, type MapSymbolLayer, type MapSymbolShape,
} from './MapSymbol.helpers.js'
import { Modal } from './Modal.js'
import { Select } from './Select.js'
import { Slider } from './Slider.js'
import { SortableList } from './SortableList.js'

export interface MapSymbolEditorProps {
  /** The symbol to edit, top layer first. */
  layers: readonly MapSymbolLayer[]
  /** The app's icon catalog. */
  icons: readonly MapSymbolIcon[]
  /** The layer style's colour, for the layers that take it. */
  color: string
  onApply: (layers: MapSymbolLayer[]) => void
  onClose: () => void
  favorites?: readonly MapSymbolFavorite[]
  /** Offers the star. The app saves the symbol and passes it back in `favorites`. */
  onSaveFavorite?: (layers: MapSymbolLayer[]) => void
  onRemoveFavorite?: (id: string) => void
}

type SetLayer = (patch: Partial<MapSymbolLayer>) => void

const columnStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 'var(--space-md)', minWidth: 0 }
const headingStyle: CSSProperties = { flex: 1, fontSize: 12, fontWeight: 600, color: 'var(--color-text-primary)' }

/** The draft symbol, its selected layer and the edits on them. */
function useDraft(initial: readonly MapSymbolLayer[]) {
  const [layers, setLayers] = useState<MapSymbolLayer[]>(() => [...initial])
  const [selectedId, setSelectedId] = useState(initial[0]?.id ?? '')
  const selected = layers.find(l => l.id === selectedId) ?? layers.at(0)
  const add = (layer: MapSymbolLayer) => {
    setLayers([layer, ...layers])
    setSelectedId(layer.id)
  }
  const change = (id: string, patch: Partial<MapSymbolLayer>) =>
    setLayers(ls => ls.map(l => (l.id === id ? { ...l, ...patch } as MapSymbolLayer : l)))
  const remove = (id: string) => setLayers(ls => ls.filter(l => l.id !== id))
  return { layers, setLayers, selected, select: setSelectedId, add, change, remove }
}

type Draft = ReturnType<typeof useDraft>

function FavoriteStar({ layers, favorites, onSave, onRemove }: {
  layers: MapSymbolLayer[]
  favorites: readonly MapSymbolFavorite[]
  onSave: (layers: MapSymbolLayer[]) => void
  onRemove?: (id: string) => void
}) {
  const saved = favorites.find(f => sameMapSymbol(f.layers, layers))
  const label = saved ? 'Remove from favorites' : 'Save to favorites'
  return (
    <Button
      size="xs"
      variant="ghost"
      icon={saved ? <TbStarFilled /> : <TbStar />}
      aria-pressed={!!saved}
      aria-label={label}
      title={label}
      disabled={layers.length === 0 || (!!saved && !onRemove)}
      onClick={() => (saved ? onRemove?.(saved.id) : onSave(layers))}
    />
  )
}

function LayerRow({ layer, icons, color, selected, onSelect, onHide }: {
  layer: MapSymbolLayer
  icons: readonly MapSymbolIcon[]
  color: string
  selected: boolean
  onSelect: () => void
  onHide: () => void
}) {
  const label = mapSymbolLayerLabel(layer, icons)
  // The layer alone and centred. An icon is drawn in the text colour: its own ink is often as dark as the tile.
  const thumb: MapSymbolLayer = { ...layer, size: 100, x: 0, y: 0, hidden: false, ...(layer.kind === 'icon' ? { color: 'var(--color-text-primary)' } : {}) }
  const visibility = layer.hidden ? 'Show' : 'Hide'
  return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', minWidth: 0, paddingRight: 4, borderRadius: 4, background: selected ? 'var(--highlight-bg)' : undefined }}>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', height: 34, padding: '0 4px', border: 'none', background: 'none', color: 'var(--color-text-primary)', fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: selected ? 600 : 400, textAlign: 'left', cursor: 'pointer', opacity: layer.hidden ? 0.5 : 1 }}
      >
        <MapSymbolPreview layers={[thumb]} icons={icons} color={color} size={24} background={layer.kind === 'shape'} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
      </button>
      <Button size="xs" variant="ghost" icon={layer.hidden ? <TbEyeOff /> : <TbEye />} aria-label={`${visibility} ${label}`} title={visibility} onClick={onHide} />
    </div>
  )
}

function LayerList({ draft, icons, color }: { draft: Draft; icons: readonly MapSymbolIcon[]; color: string }) {
  const addRef = useRef<HTMLButtonElement>(null)
  const [adding, setAdding] = useState(false)
  const { layers, selected } = draft
  const add = (kind: string) => {
    draft.add(kind === 'icon' ? newMapSymbolIcon(layers, icons[0].name) : newMapSymbolShape(layers, 'circle'))
    setAdding(false)
  }
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 4 }}>
        <span style={headingStyle}>Layers</span>
        <Button ref={addRef} size="xs" variant="ghost" active={adding} icon={<TbPlus />} aria-label="Add layer" title="Add layer" aria-expanded={adding} onClick={() => setAdding(a => !a)} />
      </div>
      <SortableList
        items={layers}
        getId={l => l.id}
        onReorder={draft.setLayers}
        itemLabel="layer"
        gap={2}
        renderItem={l => (
          <LayerRow layer={l} icons={icons} color={color} selected={l.id === selected?.id} onSelect={() => draft.select(l.id)} onHide={() => draft.change(l.id, { hidden: !l.hidden })} />
        )}
      />
      <Flyout
        open={adding}
        onClose={() => setAdding(false)}
        anchorRef={addRef}
        side="below"
        width={170}
        estimatedHeight={90}
        ariaLabel="Add layer"
        onSelect={add}
        items={[
          { id: 'shape', label: 'Shape', icon: <TbShape /> },
          { id: 'icon', label: 'Icon', icon: <TbPhoto />, disabled: icons.length === 0, disabledReason: 'No icons available' },
        ]}
      />
    </div>
  )
}

function SettingRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr)', alignItems: 'center', minHeight: 30, fontSize: 12 }}>
      <span style={{ color: 'var(--color-text-secondary)' }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', minWidth: 0 }}>{children}</div>
    </div>
  )
}

/** A number with its unit. What is typed stays as typed until the field is left; the value follows
 *  every readable number, held to its limits. */
function NumberField({ label, lead, unit, value, limits, onChange }: {
  label: string
  lead?: string
  unit: string
  value: number
  limits: { min: number; max: number }
  onChange: (value: number) => void
}) {
  const [typed, setTyped] = useState<string | null>(null)
  const affix: CSSProperties = { position: 'absolute', top: '50%', transform: 'translateY(-50%)', fontSize: 11, color: 'var(--color-text-secondary)', pointerEvents: 'none' }
  return (
    <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
      {lead && <span aria-hidden style={{ ...affix, left: 8 }}>{lead}</span>}
      <Input
        value={typed ?? String(value)}
        inputMode="decimal"
        aria-label={label}
        onChange={e => {
          setTyped(e.target.value)
          const next = Number(e.target.value)
          if (e.target.value.trim() !== '' && Number.isFinite(next)) onChange(Math.min(limits.max, Math.max(limits.min, next)))
        }}
        onBlur={() => setTyped(null)}
        style={{ width: '100%', height: 30, fontSize: 12, padding: lead ? '0 22px 0 24px' : '0 22px 0 8px' }}
      />
      <span aria-hidden style={{ ...affix, right: 8 }}>{unit}</span>
    </div>
  )
}

function ShapeField({ value, onPick }: { value: MapSymbolShape; onPick: (shape: MapSymbolShape) => void }) {
  return (
    <div role="group" aria-label="Shape" style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2, padding: '4px 0' }}>
      {MAP_SYMBOL_SHAPES.map(s => (
        <Button
          key={s.id}
          size="xs"
          variant="ghost"
          active={s.id === value}
          aria-pressed={s.id === value}
          aria-label={s.label}
          title={s.label}
          onClick={() => onPick(s.id)}
          style={{ width: '100%', height: 34 }}
          icon={<svg width={20} height={20} viewBox="-54 -54 108 108" aria-hidden><path d={s.path} fill="currentColor" fillRule="evenodd" /></svg>}
        />
      ))}
    </div>
  )
}

function ColorField({ layer, color, set }: { layer: MapSymbolLayer; color: string; set: SetLayer }) {
  return (
    <SettingRow label="Color">
      <Select
        value={layer.color === null ? 'style' : 'fixed'}
        ariaLabel="Color"
        onChange={v => set({ color: v === 'fixed' ? color : null })}
        options={[{ value: 'style', label: 'From the layer style' }, { value: 'fixed', label: 'Fixed color' }]}
        style={{ flex: 1, minWidth: 0, height: 30, fontSize: 12 }}
      />
      {layer.color !== null && <ColorPicker value={layer.color} onChange={hex => set({ color: hex })} aria-label="Fixed color" />}
    </SettingRow>
  )
}

/** Where the layer sits and how it turns. */
function PlacementFields({ layer, set }: { layer: MapSymbolLayer; set: SetLayer }) {
  return (
    <>
      <SettingRow label="Opacity"><div style={{ flex: 1 }}><Slider value={Math.round(layer.opacity * 100)} min={0} max={100} onChange={v => set({ opacity: v / 100 })} aria-label="Opacity" formatValue={v => `${v}%`} /></div></SettingRow>
      <SettingRow label="Size"><div style={{ flex: 1 }}><Slider value={layer.size} {...MAP_SYMBOL_LIMITS.size} onChange={v => set({ size: v })} aria-label="Size" formatValue={v => `${v}%`} /></div></SettingRow>
      <SettingRow label="Position">
        <NumberField label="Horizontal position" lead="X" unit="%" value={layer.x} limits={MAP_SYMBOL_LIMITS.offset} onChange={v => set({ x: v })} />
        <NumberField label="Vertical position" lead="Y" unit="%" value={layer.y} limits={MAP_SYMBOL_LIMITS.offset} onChange={v => set({ y: v })} />
      </SettingRow>
      <SettingRow label="Rotation"><NumberField label="Rotation" unit="°" value={layer.rotation} limits={MAP_SYMBOL_LIMITS.rotation} onChange={v => set({ rotation: v })} /></SettingRow>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, paddingLeft: 72, minHeight: 24 }}>
        <Checkbox checked={layer.turnsWithHeading} label="Turn with heading" onChange={on => set({ turnsWithHeading: on })} />
        <InfoTip label="Turn with heading">This layer turns around the symbol with each feature&apos;s heading. Other layers stay upright.</InfoTip>
      </div>
    </>
  )
}

function LayerSettings({ draft, layer, icons, color }: { draft: Draft; layer: MapSymbolLayer; icons: readonly MapSymbolIcon[]; color: string }) {
  const set: SetLayer = patch => draft.change(layer.id, patch)
  const only = draft.layers.length === 1
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid var(--color-glass-border)', paddingTop: 'var(--space-md)' }}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <span style={headingStyle}>{mapSymbolLayerLabel(layer, icons)}</span>
        <Button size="xs" variant="ghost" icon={<TbCopy />} aria-label="Duplicate layer" title="Duplicate" onClick={() => draft.add(copyMapSymbolLayer(draft.layers, layer))} />
        <Button size="xs" variant="ghost" icon={<TbTrash />} aria-label="Delete layer" title={only ? 'A symbol needs at least one layer' : 'Delete'} disabled={only} onClick={() => draft.remove(layer.id)} />
      </div>
      {layer.kind === 'shape'
        ? <ShapeField value={layer.shape} onPick={shape => set({ shape })} />
        : <SettingRow label="Icon"><MapSymbolIconField value={layer.icon} icons={icons} onPick={icon => set({ icon })} /></SettingRow>}
      <ColorField layer={layer} color={color} set={set} />
      {layer.kind === 'shape' && (
        <SettingRow label="Outline">
          <NumberField label="Outline width" unit="px" value={layer.outlineWidth} limits={MAP_SYMBOL_LIMITS.outlineWidth} onChange={v => set({ outlineWidth: v })} />
          <ColorPicker value={layer.outlineColor} onChange={hex => set({ outlineColor: hex })} aria-label="Outline color" />
        </SettingRow>
      )}
      <PlacementFields layer={layer} set={set} />
    </div>
  )
}

export function MapSymbolEditor({ layers, icons, color, onApply, onClose, favorites = [], onSaveFavorite, onRemoveFavorite }: MapSymbolEditorProps) {
  const draft = useDraft(layers)
  const { selected } = draft
  return (
    <Modal
      title="Edit symbol"
      width={860}
      resizable={false}
      onClose={onClose}
      titleActions={onSaveFavorite && <FavoriteStar layers={draft.layers} favorites={favorites} onSave={onSaveFavorite} onRemove={onRemoveFavorite} />}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 300px', gap: 'var(--space-lg)', minHeight: 500, color: 'var(--color-text-primary)' }}>
        <MapSymbolCanvas layers={draft.layers} icons={icons} color={color} selected={selected} onSelect={draft.select} onChange={draft.change} />
        <div style={columnStyle}>
          <LayerList draft={draft} icons={icons} color={color} />
          {selected && <LayerSettings key={selected.id} draft={draft} layer={selected} icons={icons} color={color} />}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-sm)', marginTop: 'var(--space-lg)', borderTop: '1px solid var(--color-glass-border)', paddingTop: 'var(--space-md)' }}>
        <Button size="sm" variant="secondary" onClick={onClose}>Cancel</Button>
        <Button size="sm" variant="primary" disabled={draft.layers.length === 0} onClick={() => onApply(draft.layers)}>Apply</Button>
      </div>
    </Modal>
  )
}
