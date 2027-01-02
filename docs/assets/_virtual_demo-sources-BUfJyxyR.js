var e={theme:{code:`import { TbBolt } from 'react-icons/tb'
import { Badge, Button, ButtonPalette, useTheme } from '@kineticlogic/staresdk'

function ThemeDemo() {
  const { theme, commitTheme } = useTheme()
  return (
    <div className="row" style={{ gap: 'var(--space-md)' }}>
      <span className="muted">Current theme</span>
      <Badge size="sm" uppercase color="brand">{theme}</Badge>
      <ButtonPalette ariaLabel="Theme">
        <Button size="sm" variant="secondary" active={theme === 'dark'} icon={<TbBolt />} onClick={() => commitTheme('dark')}>Dark</Button>
        <Button size="sm" variant="secondary" active={theme === 'light'} icon={<TbBolt />} onClick={() => commitTheme('light')}>Light</Button>
      </ButtonPalette>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[65,77]},anatomy:{code:`import { useState } from 'react'
import { TbX } from 'react-icons/tb'
import { Avatar, Badge, Button, CollapsiblePanel, DataTable, Disclosure, Input, ItemClassificationBar, Label, PageHeader, Tabs, type BadgeColor, type DataTableColumn } from '@kineticlogic/staresdk'

interface Track {
  id: string
  callsign: string
  domain: 'Air' | 'Sea' | 'Land'
  status: 'live' | 'lagging' | 'stale'
  speed: number | null
  updated: number
}

const STATUS_COLOR: Record<Track['status'], BadgeColor> = { live: 'success', lagging: 'warning', stale: 'danger' }

const CALLSIGNS = ['VIPER 21', 'EVER GIVEN', 'RAVEN 04', 'MAERSK OHIO', 'HAWK 11', 'CONVOY 3', 'GHOST 7', 'NORDIC STAR', 'TALON 2', 'PATROL 9']

const TRACKS: Track[] = Array.from({ length: 48 }, (_, i) => ({
  id: \`TRK-\${String(400 + i * 7).padStart(4, '0')}\`,
  callsign: \`\${CALLSIGNS[i % CALLSIGNS.length]}\${i >= CALLSIGNS.length ? \` ·\${Math.floor(i / CALLSIGNS.length)}\` : ''}\`,
  domain: (['Air', 'Sea', 'Land'] as const)[i % 3],
  status: (['live', 'live', 'lagging', 'live', 'stale'] as const)[i % 5],
  speed: i % 9 === 4 ? null : Math.round(((i * 37) % 480) + 8),
  updated: 1_791_302_400 - i * 113,
}))

const TRACK_COLUMNS: DataTableColumn<Track>[] = [
  { key: 'id', header: 'Track', mono: true, width: 110, sortValue: t => t.id },
  { key: 'callsign', header: 'Callsign', sortValue: t => t.callsign },
  { key: 'domain', header: 'Domain', width: 90, sortValue: t => t.domain },
  { key: 'status', header: 'Status', width: 100, render: t => <Badge size="sm" uppercase color={STATUS_COLOR[t.status]}>{t.status}</Badge>, sortValue: t => t.status },
  { key: 'speed', header: 'Speed (kn)', width: 110, align: 'right', mono: true, render: t => t.speed ?? '—', sortValue: t => t.speed },
  { key: 'updated', header: 'Updated', width: 110, mono: true, render: t => new Date(t.updated * 1000).toISOString().slice(11, 19), sortValue: t => t.updated },
]

function DrawerBody({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div style={{ fontFamily: 'var(--font-sans)', display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderBottom: '1px solid var(--color-glass-border)' }}>
        <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--color-accent)', flex: 1 }}>{title}</span>
        <Button variant="ghost" size="xs" icon={<TbX />} aria-label="Close" title="Close" onClick={onClose} />
      </div>
      <div style={{ padding: 'var(--space-md)', display: 'flex', flexDirection: 'column', gap: 'var(--space-md)', fontSize: 12 }}>
        <ItemClassificationBar banner="UNCLASSIFIED" level="UNCLASSIFIED" />
        <div className="field"><Label htmlFor="drawer-name">Name</Label><Input id="drawer-name" defaultValue={title} /></div>
        <Disclosure label="Details">
          <div className="mono" style={{ paddingLeft: 20, color: 'var(--color-text-secondary)' }}>lat 38.8895 · lon -77.0353</div>
        </Disclosure>
      </div>
    </div>
  )
}

function AnatomyDemo() {
  const [view, setView] = useState('tracks')
  const [selected, setSelected] = useState<string | null>(null)
  return (
    <div className="frame" style={{ height: 460, border: 'none', borderRadius: 0, display: 'flex', flexDirection: 'column', fontFamily: 'var(--font-sans)' }}>
      <PageHeader title="OpenTrack" appName="OpenTrack" actions={<Avatar size={28} username="jdoe" firstName="Jane" lastName="Doe" />} />
      <Tabs variant="bar" aria-label="Workspaces" value={view} onChange={setView}
        tabs={[{ id: 'sources', label: 'Sources' }, { id: 'tracks', label: 'Tracks' }, { id: 'schema', label: 'Schema' }]} />
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <div style={{ flex: 1, overflowY: 'auto', padding: 'var(--space-lg)', display: 'flex', flexDirection: 'column', gap: 'var(--space-md)', minWidth: 0 }}>
          {view === 'tracks' ? (
            <>
              <CollapsiblePanel title="Tracks" badge={String(TRACKS.length)}>
                <DataTable aria-label="Tracks" rows={TRACKS} rowKey={t => t.id} columns={TRACK_COLUMNS.slice(0, 5)} maxHeight={200}
                  selectedKey={selected} onRowClick={t => setSelected(t.id)} />
              </CollapsiblePanel>
              <CollapsiblePanel title="Retention" defaultOpen={false}><span>Tracks are kept for 30 days.</span></CollapsiblePanel>
            </>
          ) : (
            <CollapsiblePanel title={view === 'sources' ? 'Sources' : 'Schema'}>
              <span className="muted" style={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}>{view === 'sources' ? 'No sources' : 'Loading…'}</span>
            </CollapsiblePanel>
          )}
        </div>
        {selected && (
          <aside aria-label="Track detail" style={{ width: 260, flexShrink: 0, background: 'var(--color-glass-bg)', borderLeft: '1px solid var(--color-glass-border)', boxShadow: 'var(--shadow-deep)' }}>
            <DrawerBody title={selected} onClose={() => setSelected(null)} />
          </aside>
        )}
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1949,1981]},icons:{code:`import { TbBell, TbChartLine, TbDatabase, TbDownload, TbFilter, TbHome, TbLayersSubtract, TbMap2, TbPolygon, TbRadar2, TbRuler2, TbSearch, TbSettings, TbShare, TbTag, TbTool, TbUpload, TbUsers } from 'react-icons/tb'

function IconsDemo() {
  const icons = [TbHome, TbMap2, TbRadar2, TbLayersSubtract, TbDatabase, TbChartLine, TbPolygon, TbRuler2, TbSearch, TbFilter, TbBell, TbUsers, TbSettings, TbShare, TbDownload, TbUpload, TbTool, TbTag]
  return (
    <div className="row" style={{ gap: 'var(--space-md)', color: 'var(--color-text-secondary)' }}>
      {icons.map((Icon, i) => <Icon key={i} size={20} aria-hidden />)}
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[79,86]},button:{code:`import { TbPlus, TbRefresh, TbSettings, TbTrash, TbArrowDown } from 'react-icons/tb'
import { Button } from '@kineticlogic/staresdk'

function ButtonDemo() {
  return (
    <div className="stack">
      <div className="row">
        <Button variant="primary" icon={<TbPlus />}>Add source</Button>
        <Button variant="secondary">Cancel</Button>
        <Button variant="danger" icon={<TbTrash />}>Delete</Button>
        <Button variant="ghost" size="xs" icon={<TbRefresh />} aria-label="Refresh" title="Refresh" />
        <Button variant="secondary" active>Selected</Button>
        <Button variant="primary" disabled>Disabled</Button>
        <Button variant="secondary" size="sm" floating icon={<TbArrowDown />}>Jump to latest</Button>
      </div>
      <div className="row">
        {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map(s =>
          s === 'xs'
            ? <Button key={s} size="xs" variant="secondary" icon={<TbSettings />} aria-label="Settings" title="Settings" />
            : <Button key={s} size={s} variant="secondary" icon={<TbSettings />}>Size {s}</Button>,
        )}
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[90,111]},buttonpalette:{code:`import { useState } from 'react'
import { TbLayersSubtract, TbPointer, TbPolygon, TbRuler2 } from 'react-icons/tb'
import { Button, ButtonPalette } from '@kineticlogic/staresdk'

function ButtonPaletteDemo() {
  const [tool, setTool] = useState('select')
  const tools = [
    { id: 'select', label: 'Select', icon: <TbPointer /> },
    { id: 'measure', label: 'Measure', icon: <TbRuler2 /> },
    { id: 'draw', label: 'Draw area', icon: <TbPolygon /> },
    { id: 'layers', label: 'Layers', icon: <TbLayersSubtract /> },
  ]
  return (
    <div className="row" style={{ gap: 'var(--space-xl)', alignItems: 'flex-start' }}>
      <ButtonPalette ariaLabel="Map tools">
        {tools.map(t => (
          <Button key={t.id} variant="ghost" size="xs" icon={t.icon} aria-label={t.label} title={t.label} active={tool === t.id} onClick={() => setTool(t.id)} />
        ))}
      </ButtonPalette>
      <ButtonPalette ariaLabel="Layout" orientation="vertical" style={{ width: 160 }}>
        <Button size="sm" variant="secondary" active={tool === 'select'} onClick={() => setTool('select')}>Map</Button>
        <Button size="sm" variant="secondary" active={tool === 'measure'} onClick={() => setTool('measure')}>Split</Button>
        <Button size="sm" variant="secondary" active={tool === 'draw'} onClick={() => setTool('draw')}>Table</Button>
      </ButtonPalette>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[113,135]},buttonpalettepopover:{code:`import { useState } from 'react'
import { TbGridDots, TbPointer, TbRuler2 } from 'react-icons/tb'
import { Button, ButtonPalette, ButtonPalettePopover, Checkbox, RadioGroup, Select } from '@kineticlogic/staresdk'

function ButtonPalettePopoverDemo() {
  const [open, setOpen] = useState<'measure' | 'grid' | null>(null)
  const [unit, setUnit] = useState('km')
  const [mode, setMode] = useState('distance')
  const [lines, setLines] = useState(true)
  const [labels, setLabels] = useState(false)
  const toggle = (id: 'measure' | 'grid') => setOpen(o => (o === id ? null : id))
  return (
    <div className="frame" style={{ height: 300, padding: 'var(--space-md)' }}>
      <ButtonPalette ariaLabel="Map tools" orientation="vertical">
        <Button variant="ghost" size="xs" icon={<TbPointer />} aria-label="Select" title="Select" />
        <ButtonPalettePopover
          open={open === 'measure'}
          onClose={() => setOpen(null)}
          closeOnOutsideClick={false}
          ariaLabel="Measure"
          title="Measure"
          width={200}
          trigger={
            <Button variant="ghost" size="xs" icon={<TbRuler2 />} aria-label="Measure" title="Measure"
              active={open === 'measure'} aria-expanded={open === 'measure'} onClick={() => toggle('measure')} />
          }
        >
          <div className="stack" style={{ gap: 'var(--space-sm)', padding: 'var(--space-xs) var(--space-sm) var(--space-sm)' }}>
            <RadioGroup ariaLabel="Measure" size="sm" value={mode} onChange={setMode}
              options={[{ value: 'distance', label: 'Distance' }, { value: 'area', label: 'Area' }, { value: 'bearing', label: 'Bearing' }]} />
            <Select ariaLabel="Unit" value={unit} onChange={v => setUnit(v ?? 'km')}
              options={[{ value: 'km', label: 'Kilometres' }, { value: 'nm', label: 'Nautical miles' }, { value: 'mi', label: 'Miles' }]} />
            <span className="caption">Stays open on map clicks</span>
          </div>
        </ButtonPalettePopover>
        <ButtonPalettePopover
          open={open === 'grid'}
          onClose={() => setOpen(null)}
          ariaLabel="Graticule"
          title="Graticule"
          width={200}
          autoFocus
          trigger={
            <Button variant="ghost" size="xs" icon={<TbGridDots />} aria-label="Graticule" title="Graticule"
              active={open === 'grid'} aria-expanded={open === 'grid'} onClick={() => toggle('grid')} />
          }
        >
          <div className="stack" style={{ gap: 'var(--space-sm)', padding: 'var(--space-xs) var(--space-sm) var(--space-sm)' }}>
            <Checkbox label="Grid lines" checked={lines} onChange={setLines} />
            <Checkbox label="Labels" checked={labels} onChange={setLabels} />
          </div>
        </ButtonPalettePopover>
      </ButtonPalette>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[137,188]},savebutton:{code:`import { useState } from 'react'
import { Input, Label, SaveButton } from '@kineticlogic/staresdk'

function SaveButtonDemo() {
  const [value, setValue] = useState('AIS — Channel')
  const [baseline, setBaseline] = useState(value)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const dirty = value !== baseline
  return (
    <div className="row" style={{ alignItems: 'flex-end' }}>
      <div className="field" style={{ width: 240 }}>
        <Label htmlFor="demo-save-name">Source name</Label>
        <Input id="demo-save-name" value={value} onChange={e => { setValue(e.target.value); setSaved(false) }} />
      </div>
      <SaveButton
        dirty={dirty}
        saving={saving}
        saved={saved}
        onSave={() => {
          setSaving(true)
          setTimeout(() => { setSaving(false); setSaved(true); setBaseline(value) }, 900)
        }}
      />
      <span className="caption">Edit the name to enable Save.</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[190,214]},popovermenubutton:{code:`import { TbDownload, TbPencil, TbShare, TbTrash } from 'react-icons/tb'
import { PopoverMenuButton, useToast } from '@kineticlogic/staresdk'

function PopoverMenuButtonDemo() {
  const { toast } = useToast()
  const say = (message: string) => () => toast({ variant: 'info', message })
  return (
    <div
      role="menu"
      aria-label="Source actions"
      style={{ width: 200, padding: 4, display: 'flex', flexDirection: 'column', gap: 2, background: 'var(--surface-layer-2)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-standard)' }}
    >
      <PopoverMenuButton role="menuitem" icon={<TbPencil />} onClick={say('Rename chosen.')}>Rename</PopoverMenuButton>
      <PopoverMenuButton role="menuitem" icon={<TbShare />} onClick={say('Share chosen.')}>Share</PopoverMenuButton>
      <PopoverMenuButton role="menuitem" icon={<TbDownload />} disabled title="Nothing to export yet" onClick={() => {}}>Export</PopoverMenuButton>
      <PopoverMenuButton role="menuitem" icon={<TbTrash />} style={{ color: 'var(--color-destructive)' }} onClick={say('Delete chosen.')}>Delete</PopoverMenuButton>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[216,231]},input:{code:`import { useState } from 'react'
import { Input, Label } from '@kineticlogic/staresdk'

function InputDemo() {
  const [value, setValue] = useState('')
  return (
    <div className="grid-2">
      <div className="field">
        <Label htmlFor="demo-callsign">Callsign</Label>
        <Input id="demo-callsign" value={value} onChange={e => setValue(e.target.value)} placeholder="e.g. VIPER 21" />
      </div>
      <div className="field">
        <Label htmlFor="demo-ip">Address</Label>
        <Input id="demo-ip" defaultValue="12.3.4" error aria-invalid />
        <span className="caption" style={{ color: 'var(--color-destructive)', marginTop: 4 }}>Enter a full IPv4 address.</span>
      </div>
      <div className="field">
        <Label htmlFor="demo-large" size="sm">Large · small label</Label>
        <Input id="demo-large" size="lg" placeholder="size=&quot;lg&quot;" />
      </div>
      <div className="field">
        <Label htmlFor="demo-disabled">Disabled</Label>
        <Input id="demo-disabled" disabled value="Read only" readOnly />
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[235,258]},textarea:{code:`import { useState } from 'react'
import { Label, Textarea } from '@kineticlogic/staresdk'

function TextareaDemo() {
  const [value, setValue] = useState('Your role: report counts and presence only.\\n\\nRULES:\\n1. Give each fact its place and time.')
  return (
    <div className="grid-2">
      <div className="field">
        <Label htmlFor="demo-notes">Notes</Label>
        <Textarea id="demo-notes" rows={4} placeholder="Add notes for the next shift" />
      </div>
      <div className="field">
        <Label htmlFor="demo-instructions">Instructions, mono</Label>
        <Textarea id="demo-instructions" mono rows={4} value={value} onChange={e => setValue(e.target.value)} />
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1222,1236]},select:{code:`import { useState } from 'react'
import { Select } from '@kineticlogic/staresdk'

const AIRCRAFT_TYPES = [
  { value: 'F16', label: 'F-16 Fighting Falcon' },
  { value: 'F35', label: 'F-35 Lightning II' },
  { value: 'KC135', label: 'KC-135 Stratotanker' },
  { value: 'MQ9', label: 'MQ-9 Reaper' },
  { value: 'SU27', label: 'Su-27 Flanker' },
]

function SelectDemo() {
  const [value, setValue] = useState<string | null>(null)
  const [type, setType] = useState<string | null>(null)
  return (
    <div className="row">
      <Select
        ariaLabel="Domain"
        placeholder="Any domain"
        value={value}
        onChange={setValue}
        style={{ width: 200 }}
        options={[{ value: 'air', label: 'Air' }, { value: 'sea', label: 'Sea' }, { value: 'land', label: 'Land' }, { value: 'space', label: 'Space', disabled: true }]}
      />
      <Select
        ariaLabel="Aircraft type"
        placeholder="Type to search"
        searchable
        value={type}
        onChange={setType}
        style={{ width: 220 }}
        options={AIRCRAFT_TYPES}
      />
      <span className="caption mono">value: {JSON.stringify(value)}, type: {JSON.stringify(type)}</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[268,293]},fieldselect:{code:`import { useState } from 'react'
import { FieldSelect } from '@kineticlogic/staresdk'

function FieldSelectDemo() {
  const [value, setValue] = useState<string | null>('callsign')
  return (
    <div className="row">
      <FieldSelect
        ariaLabel="Label field"
        allowNone
        value={value}
        onChange={setValue}
        style={{ width: 200 }}
        fields={[{ name: 'callsign' }, { name: 'mmsi' }, { name: 'flag' }, { name: 'geometry', disabled: true, disabledReason: 'Not a text field' }]}
      />
      <span className="caption mono">value: {JSON.stringify(value)}</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[295,310]},multiselect:{code:`import { useState, type CSSProperties } from 'react'
import { TbMenu2 } from 'react-icons/tb'
import { MultiSelect } from '@kineticlogic/staresdk'

const narrow: CSSProperties = { maxWidth: 320 }

function MultiSelectDemo() {
  const [value, setValue] = useState(['viewer', 'operator'])
  return (
    <div style={narrow}>
      <MultiSelect
        ariaLabel="Roles"
        value={value}
        onChange={setValue}
        options={[
          { value: 'viewer', label: 'Viewer', locked: true },
          { value: 'operator', label: 'Operator' },
          { value: 'analyst', label: 'Analyst' },
          { value: 'admin', label: 'Administrator' },
        ]}
      />
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-md)' }}>
        <MultiSelect
          ariaLabel="Columns"
          icon={<TbMenu2 />}
          align="right"
          value={value}
          onChange={setValue}
          options={[
            { value: 'viewer', label: 'Viewer', locked: true },
            { value: 'operator', label: 'Operator' },
            { value: 'analyst', label: 'Analyst' },
            { value: 'admin', label: 'Administrator' },
          ]}
        />
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[336,368]},taginput:{code:`import { useState, type CSSProperties } from 'react'
import { Label, TagInput } from '@kineticlogic/staresdk'

const narrow: CSSProperties = { maxWidth: 320 }

function TagInputDemo() {
  const [elnots, setElnots] = useState(['3E2AA', '3F1BB'])
  const [tags, setTags] = useState(['maritime'])
  return (
    <div style={narrow}>
      <Label htmlFor="demo-elnots">ELNOTs</Label>
      <TagInput
        id="demo-elnots"
        ariaLabel="ELNOTs"
        value={elnots}
        onChange={setElnots}
        normalize={(v) => v.toUpperCase()}
        validate={(v) => (/^[0-9A-Z]{5}$/.test(v) ? null : 'An ELNOT is five letters or digits')}
        placeholder="Add an ELNOT…"
      />
      <div style={{ marginTop: 'var(--space-md)' }}>
        <Label htmlFor="demo-tags">Tags</Label>
        <TagInput id="demo-tags" ariaLabel="Tags" value={tags} onChange={setTags} suggestions={['maritime', 'air', 'land', 'space', 'cyber']} placeholder="Add a tag…" />
      </div>
      <span className="caption mono">value: {JSON.stringify(elnots)}</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[312,334]},unitselect:{code:`import { useState } from 'react'
import { UnitSelect, distanceToMeters, durationToSeconds, speedToMetersPerSecond, type DistanceUnit, type SpeedUnit, type TimeUnit } from '@kineticlogic/staresdk'

function UnitSelectDemo() {
  const [unit, setUnit] = useState('nmi')
  const [elev, setElev] = useState('ft')
  const [conf, setConf] = useState('0.95')
  const [speed, setSpeed] = useState('kn')
  const [time, setTime] = useState('min')
  return (
    <div className="stack">
      <div className="row">
        <UnitSelect family="distance" value={unit} onChange={setUnit} ariaLabel="Distance unit" style={{ width: 160 }} />
        <span className="caption mono">12 {unit} = {Math.round(distanceToMeters(12, unit as DistanceUnit)).toLocaleString()} m</span>
      </div>
      <div className="row">
        <UnitSelect family="elevation" value={elev} onChange={setElev} ariaLabel="Elevation unit" style={{ width: 160 }} />
        <UnitSelect family="confidence" value={conf} onChange={setConf} ariaLabel="Confidence level" style={{ width: 160 }} />
      </div>
      <div className="row">
        <UnitSelect family="speed" value={speed} onChange={setSpeed} ariaLabel="Speed unit" style={{ width: 160 }} />
        <span className="caption mono">20 {speed} = {speedToMetersPerSecond(20, speed as SpeedUnit).toFixed(2)} m/s</span>
      </div>
      <div className="row">
        <UnitSelect family="time" value={time} onChange={setTime} ariaLabel="Time unit" style={{ width: 160 }} />
        <span className="caption mono">2 {time} = {durationToSeconds(2, time as TimeUnit).toLocaleString()} s</span>
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[370,396]},toggle:{code:`import { useState } from 'react'
import { Toggle } from '@kineticlogic/staresdk'

function ToggleDemo() {
  const [labels, setLabels] = useState(true)
  const [airgap, setAirgap] = useState(false)
  return (
    <div className="stack" style={{ gap: 'var(--space-sm)' }}>
      <label className="row" style={{ gap: 'var(--space-md)' }}>
        <Toggle value={labels} onChange={setLabels} aria-label="Show labels" />
        <span>Show labels</span>
      </label>
      <label className="row" style={{ gap: 'var(--space-md)' }}>
        <Toggle size="sm" value={airgap} onChange={setAirgap} onColor="var(--status-warning)" aria-label="Disconnected mode" />
        <span>Disconnected mode <span className="caption">(size="sm", warning colour)</span></span>
      </label>
      <label className="row" style={{ gap: 'var(--space-md)' }}>
        <Toggle value={false} onChange={() => {}} disabled aria-label="Unavailable" />
        <span className="muted">Disabled</span>
      </label>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[398,417]},slider:{code:`import { useState, type CSSProperties } from 'react'
import { Slider } from '@kineticlogic/staresdk'

const narrow: CSSProperties = { maxWidth: 320 }

function SliderDemo() {
  const [scale, setScale] = useState(1.5)
  return <div style={narrow}><Slider min={0.5} max={4} step={0.25} value={scale} onChange={setScale} aria-label="Symbol scale" formatValue={v => \`\${v}×\`} /></div>
}
`,file:`docs/src/demos.tsx`,lines:[419,422]},opacityslider:{code:`import { useState, type CSSProperties } from 'react'
import { OpacitySlider } from '@kineticlogic/staresdk'

const narrow: CSSProperties = { maxWidth: 320 }

function OpacitySliderDemo() {
  const [opacity, setOpacity] = useState(70)
  return (
    <div className="row" style={narrow}>
      <OpacitySlider value={opacity} onChange={setOpacity} aria-label="Layer opacity" />
      <span className="caption mono" style={{ minWidth: 36 }}>{opacity}%</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[424,432]},rangeslider:{code:`import { useState, type CSSProperties } from 'react'
import { RangeSlider } from '@kineticlogic/staresdk'

const narrow: CSSProperties = { maxWidth: 320 }

function RangeSliderDemo() {
  const [range, setRange] = useState<[number, number]>([16, 48])
  return (
    <div style={narrow}>
      <RangeSlider
        minValue={range[0]}
        maxValue={range[1]}
        min={8}
        max={96}
        ariaLabels={['Smallest cluster', 'Largest cluster']}
        formatValue={v => \`\${v} px\`}
        onChange={(lo, hi) => setRange([lo, hi])}
      />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[434,449]},zoomrangeslider:{code:`import { useState, type CSSProperties } from 'react'
import { ZoomRangeSlider } from '@kineticlogic/staresdk'

const narrow: CSSProperties = { maxWidth: 320 }

function ZoomRangeSliderDemo() {
  const [range, setRange] = useState<[number, number]>([4, 14])
  return (
    <div style={narrow}>
      <ZoomRangeSlider minValue={range[0]} maxValue={range[1]} currentZoom={9} onChange={(lo, hi) => setRange([lo, hi])} />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[451,458]},colorpicker:{code:`import { useState } from 'react'
import { ColorPicker } from '@kineticlogic/staresdk'

function ColorPickerDemo() {
  const [hex, setHex] = useState('#0faf73')
  return (
    <div className="row">
      <ColorPicker value={hex} onChange={setHex} aria-label="Track colour" />
      <span className="caption mono">{hex}</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[460,468]},fontpicker:{code:`import { useState, type CSSProperties } from 'react'
import { FontPicker } from '@kineticlogic/staresdk'

const narrow: CSSProperties = { maxWidth: 320 }

const FONTS = [
  { value: 'sans', label: 'Montserrat', family: 'var(--font-sans)' },
  { value: 'mono', label: 'Roboto Mono', family: 'var(--font-mono)' },
  { value: 'serif', label: 'Serif', family: 'Georgia, serif' },
]

function FontPickerDemo() {
  const [font, setFont] = useState('sans')
  return <div style={narrow}><FontPicker value={font} options={FONTS} onChange={setFont} ariaLabel="Label font" /></div>
}
`,file:`docs/src/demos.tsx`,lines:[476,479]},mapreferencepoint:{code:`import { useState } from 'react'
import { TbMapPinFilled } from 'react-icons/tb'
import { Button, MapReferencePoint } from '@kineticlogic/staresdk'

const SYMBOL_COLOR = '#ffb454'

function MapReferencePointDemo() {
  const [shown, setShown] = useState(0)
  const [marked, setMarked] = useState(true)
  const go = (marker: boolean) => { setMarked(marker); setShown(n => n + 1) }
  return (
    <div className="stack">
      <div className="row">
        <Button size="sm" onClick={() => go(false)}>Go to a feature</Button>
        <Button size="sm" onClick={() => go(true)}>Go to a coordinate</Button>
      </div>
      <div style={{ height: 150, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
        {shown > 0 && (
          <MapReferencePoint
            key={shown}
            color={SYMBOL_COLOR}
            marker={marked ? <TbMapPinFilled size={32} color={SYMBOL_COLOR} /> : undefined}
            onDismiss={() => setShown(0)}
          />
        )}
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[518,540]},mapsymboleditor:{code:`import { useState } from 'react'
import { TbPencil, TbAnchor, TbPlane, TbShip } from 'react-icons/tb'
import { Button, MapSymbolEditor, MapSymbolPreview, newMapSymbolIcon, newMapSymbolShape, type MapSymbolFavorite, type MapSymbolIcon, type MapSymbolLayer } from '@kineticlogic/staresdk'

const SYMBOL_ICONS: MapSymbolIcon[] = [
  { name: 'ship', label: 'Ship', category: 'Maritime', Icon: TbShip },
  { name: 'anchor', label: 'Anchor', category: 'Maritime', Icon: TbAnchor },
  { name: 'plane', label: 'Plane', category: 'Air', Icon: TbPlane },
]

const SYMBOL_COLOR = '#ffb454'

const VESSEL: MapSymbolLayer[] = [
  { ...newMapSymbolIcon([], 'ship'), id: 'icon', size: 50 },
  { ...newMapSymbolShape([], 'circle'), id: 'base', size: 82 },
  { ...newMapSymbolShape([], 'pointer'), id: 'heading', size: 40, y: 60, turnsWithHeading: true },
]

const PORT: MapSymbolLayer[] = [{ ...newMapSymbolIcon([], 'anchor'), id: 'icon', size: 50 }, { ...newMapSymbolShape([], 'diamond'), id: 'base', size: 100 }]

function MapSymbolEditorDemo() {
  const [symbol, setSymbol] = useState(VESSEL)
  const [favorites, setFavorites] = useState<MapSymbolFavorite[]>([{ id: 'port', layers: PORT }])
  const [open, setOpen] = useState(false)
  return (
    <div className="row">
      <MapSymbolPreview layers={symbol} icons={SYMBOL_ICONS} color={SYMBOL_COLOR} aria-label="Vessel symbol" />
      <Button size="sm" variant="secondary" icon={<TbPencil />} onClick={() => setOpen(true)}>Edit symbol</Button>
      {open && (
        <MapSymbolEditor
          layers={symbol}
          icons={SYMBOL_ICONS}
          color={SYMBOL_COLOR}
          onApply={next => { setSymbol(next); setOpen(false) }}
          onClose={() => setOpen(false)}
          favorites={favorites}
          onSaveFavorite={layers => setFavorites(f => [...f, { id: crypto.randomUUID(), layers }])}
          onRemoveFavorite={id => setFavorites(f => f.filter(x => x.id !== id))}
        />
      )}
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[494,516]},mapsymbolpreview:{code:`import { TbAnchor, TbPlane, TbShip } from 'react-icons/tb'
import { MapSymbolPreview, newMapSymbolIcon, newMapSymbolShape, type MapSymbolIcon, type MapSymbolLayer } from '@kineticlogic/staresdk'

const SYMBOL_ICONS: MapSymbolIcon[] = [
  { name: 'ship', label: 'Ship', category: 'Maritime', Icon: TbShip },
  { name: 'anchor', label: 'Anchor', category: 'Maritime', Icon: TbAnchor },
  { name: 'plane', label: 'Plane', category: 'Air', Icon: TbPlane },
]

const SYMBOL_COLOR = '#ffb454'

const VESSEL: MapSymbolLayer[] = [
  { ...newMapSymbolIcon([], 'ship'), id: 'icon', size: 50 },
  { ...newMapSymbolShape([], 'circle'), id: 'base', size: 82 },
  { ...newMapSymbolShape([], 'pointer'), id: 'heading', size: 40, y: 60, turnsWithHeading: true },
]

const PORT: MapSymbolLayer[] = [{ ...newMapSymbolIcon([], 'anchor'), id: 'icon', size: 50 }, { ...newMapSymbolShape([], 'diamond'), id: 'base', size: 100 }]

function MapSymbolPreviewDemo() {
  return (
    <div className="row">
      {[0, 60, 180].map(heading => <MapSymbolPreview key={heading} layers={VESSEL} icons={SYMBOL_ICONS} color={SYMBOL_COLOR} heading={heading} aria-label={\`Heading \${heading}°\`} />)}
      <MapSymbolPreview layers={PORT} icons={SYMBOL_ICONS} color={SYMBOL_COLOR} aria-label="Port" />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[542,549]},mapsymbolfavorites:{code:`import { useState } from 'react'
import { TbAnchor, TbPlane, TbShip } from 'react-icons/tb'
import { MapSymbolFavorites, MapSymbolPreview, newMapSymbolIcon, newMapSymbolShape, sameMapSymbol, type MapSymbolIcon, type MapSymbolLayer } from '@kineticlogic/staresdk'

const SYMBOL_ICONS: MapSymbolIcon[] = [
  { name: 'ship', label: 'Ship', category: 'Maritime', Icon: TbShip },
  { name: 'anchor', label: 'Anchor', category: 'Maritime', Icon: TbAnchor },
  { name: 'plane', label: 'Plane', category: 'Air', Icon: TbPlane },
]

const SYMBOL_COLOR = '#ffb454'

const VESSEL: MapSymbolLayer[] = [
  { ...newMapSymbolIcon([], 'ship'), id: 'icon', size: 50 },
  { ...newMapSymbolShape([], 'circle'), id: 'base', size: 82 },
  { ...newMapSymbolShape([], 'pointer'), id: 'heading', size: 40, y: 60, turnsWithHeading: true },
]

const PORT: MapSymbolLayer[] = [{ ...newMapSymbolIcon([], 'anchor'), id: 'icon', size: 50 }, { ...newMapSymbolShape([], 'diamond'), id: 'base', size: 100 }]

function MapSymbolFavoritesDemo() {
  const [symbol, setSymbol] = useState(PORT)
  return (
    <div className="row">
      <MapSymbolPreview layers={symbol} icons={SYMBOL_ICONS} color={SYMBOL_COLOR} aria-label={sameMapSymbol(symbol, PORT) ? 'Port' : 'Vessel'} />
      <div style={{ width: 232 }}>
        <MapSymbolFavorites favorites={[{ id: 'port', layers: PORT }, { id: 'vessel', layers: VESSEL }]} icons={SYMBOL_ICONS} color={SYMBOL_COLOR} current={symbol} onPick={setSymbol} />
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[551,561]},mapsymboliconpicker:{code:`import { useState } from 'react'
import { TbAnchor, TbPlane, TbShip } from 'react-icons/tb'
import { MapSymbolIconPicker, type MapSymbolIcon } from '@kineticlogic/staresdk'

const SYMBOL_ICONS: MapSymbolIcon[] = [
  { name: 'ship', label: 'Ship', category: 'Maritime', Icon: TbShip },
  { name: 'anchor', label: 'Anchor', category: 'Maritime', Icon: TbAnchor },
  { name: 'plane', label: 'Plane', category: 'Air', Icon: TbPlane },
]

function MapSymbolIconPickerDemo() {
  const [icons, setIcons] = useState<Record<string, string | null>>({ Arrival: SYMBOL_ICONS[0].name, Departure: null })
  return (
    <div style={{ width: 232 }}>
      {Object.entries(icons).map(([value, icon]) => (
        <div key={value} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MapSymbolIconPicker value={icon} icons={SYMBOL_ICONS} ariaLabel={value} noneLabel="Symbol's own icon" onChange={next => setIcons(i => ({ ...i, [value]: next }))} />
          {value}
        </div>
      ))}
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[563,575]},ramppicker:{code:`import { useState } from 'react'
import { Label, RampPicker } from '@kineticlogic/staresdk'

function RampPickerDemo() {
  const [ramp, setRamp] = useState('seq-viridis')
  const [reversed, setReversed] = useState(false)
  const [qual, setQual] = useState('qual-category10')
  const [qualRev, setQualRev] = useState(false)
  return (
    <div className="grid-2" style={{ maxWidth: 640 }}>
      <div className="field">
        <Label>Graduated</Label>
        <RampPicker kind="sequential-diverging" rampId={ramp} onChange={setRamp} reversed={reversed} onReverseChange={setReversed} />
      </div>
      <div className="field">
        <Label>Categorized</Label>
        <RampPicker kind="qualitative" rampId={qual} onChange={setQual} reversed={qualRev} onReverseChange={setQualRev} />
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[577,594]},filedropzone:{code:`import { useState } from 'react'
import { TbUpload } from 'react-icons/tb'
import { Button, FileDropZone, useToast } from '@kineticlogic/staresdk'

function FileDropZoneDemo() {
  const { toast } = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  return (
    <div className="stack" style={{ maxWidth: 480 }}>
      <FileDropZone
        inputId="demo-layer-file"
        label="Layer file"
        accept=".geojson,.json,.kml"
        acceptedExtensions={['geojson', 'json', 'kml']}
        file={file}
        onFileChange={f => { setFile(f); setProgress(null) }}
        onReject={message => toast({ variant: 'error', message })}
        hint="GeoJSON or KML, up to 50 MB. Nothing is uploaded from this page."
        progress={progress}
      />
      <div className="row">
        <Button
          size="sm"
          disabled={!file || progress !== null}
          icon={<TbUpload />}
          onClick={() => {
            let p = 0
            setProgress(0)
            const t = setInterval(() => {
              p += 10
              setProgress(Math.min(p, 100))
              if (p >= 100) { clearInterval(t); toast({ variant: 'success', message: \`\${file?.name} ingested (demo).\` }) }
            }, 150)
          }}
        >
          Ingest
        </Button>
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[596,633]},typeahead:{code:`import { useState } from 'react'
import { Input, Label, TypeaheadPicker, useTypeaheadKeyboard } from '@kineticlogic/staresdk'

const SITES = ['Andersen AFB', 'Aviano AB', 'Camp Lemonnier', 'Diego Garcia', 'Fort Liberty', 'Joint Base Lewis-McChord', 'Kadena AB', 'Naval Station Norfolk', 'Naval Station Rota', 'Pearl Harbor', 'Ramstein AB', 'RAF Lakenheath', 'Thule (Pituffik)', 'Yokosuka']

function TypeaheadDemo() {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const items = query.trim() ? SITES.filter(s => s.toLowerCase().includes(query.trim().toLowerCase())) : SITES
  const commit = (s: string) => { setPicked(s); setQuery(s); setOpen(false) }
  const onKeyDown = useTypeaheadKeyboard({
    open,
    itemCount: items.length,
    highlightIndex: hi,
    onHighlightChange: setHi,
    onCommit: () => items[hi] && commit(items[hi]),
    onDismiss: () => setOpen(false),
  })
  return (
    <div className="stack" style={{ maxWidth: 360 }}>
      <div style={{ position: 'relative' }}>
        <Label htmlFor="demo-site">Site</Label>
        <Input
          id="demo-site"
          value={query}
          placeholder="Search sites"
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={e => { setQuery(e.target.value); setOpen(true); setHi(0) }}
          onKeyDown={onKeyDown}
        />
        <TypeaheadPicker
          open={open}
          items={items}
          getKey={s => s}
          renderRow={s => <span style={{ fontSize: 12 }}>{s}</span>}
          onSelect={commit}
          onDismiss={() => setOpen(false)}
          highlightIndex={hi}
          onHighlightChange={setHi}
          emptyCopy="No matching sites"
          ariaLabel="Sites"
        />
      </div>
      <span className="caption mono">picked: {JSON.stringify(picked)}</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[637,681]},badge:{code:`import { TbAlertTriangle } from 'react-icons/tb'
import { Badge, type BadgeColor } from '@kineticlogic/staresdk'

function BadgeDemo() {
  const colors: BadgeColor[] = ['grey', 'brand', 'blue', 'success', 'warning', 'danger']
  return (
    <div className="stack">
      <div className="row">{colors.map(c => <Badge key={c} color={c} size="sm" uppercase>{c}</Badge>)}</div>
      <div className="row">{colors.map(c => <Badge key={c} color={c} size="sm" outline>{c}</Badge>)}</div>
      <div className="row">
        <Badge size="sm" uppercase color="success">Live</Badge>
        <Badge size="sm" uppercase color="warning" icon={<TbAlertTriangle />}>Lagging</Badge>
        <Badge size="md" color="blue">12 tracks</Badge>
        <Badge size="lg" color="grey">size lg</Badge>
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[685,699]},avatar:{code:`import { Avatar } from '@kineticlogic/staresdk'

function AvatarDemo() {
  return (
    <div className="row" style={{ gap: 'var(--space-md)' }}>
      <Avatar size={40} username="jdoe" firstName="Jane" lastName="Doe" />
      <Avatar size={32} username="mkowalski" firstName="Marek" lastName="Kowalski" />
      <Avatar size={28} username="operator7" />
      <Avatar size={24} username="broken" firstName="Image" lastName="Failed" src="https://invalid.example/avatar.png" />
      <span className="caption">Initials fallback, including a failed image.</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[701,711]},personchip:{code:`import { PersonChip, useToast } from '@kineticlogic/staresdk'

function PersonChipDemo() {
  const { toast } = useToast()
  const show = (name: string) => () => toast({ variant: 'info', message: \`Would show \${name}'s profile\` })
  return (
    <div className="stack" style={{ gap: 'var(--space-sm)' }}>
      <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-primary)' }}>
        Deleted by <PersonChip name="Dana Ellis" onClick={show('Dana Ellis')} /> on 12 Oct, restored
        by <PersonChip name="Marek Kowalski" onClick={show('Marek Kowalski')} />.
      </p>
      <div className="row" style={{ gap: 'var(--space-lg)', alignItems: 'center' }}>
        <PersonChip size="md" name="Jane Doe" subtitle="Senior Analyst" onClick={show('Jane Doe')} />
        <span className="caption">Created by <PersonChip name="operator7" /></span>
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[713,728]},infotip:{code:`import { type CSSProperties } from 'react'
import { InfoTip, Input, Label } from '@kineticlogic/staresdk'

const narrow: CSSProperties = { maxWidth: 320 }

function InfoTipDemo() {
  return (
    <div className="field" style={narrow}>
      <Label htmlFor="demo-gate" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        Gate distance
        <InfoTip label="Gate distance">Contacts further than this from a track's predicted position start a new track instead of updating it.</InfoTip>
      </Label>
      <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
        Interactive
        <InfoTip label="Interactive" interactive>
          Holds a link: <a href="#infotip">Back to InfoTip</a>
        </InfoTip>
      </div>
      <Input id="demo-gate" defaultValue="2.5" />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[778,794]},tooltip:{code:`import { useState } from 'react'
import { Tooltip } from '@kineticlogic/staresdk'

function TooltipDemo() {
  const [hover, setHover] = useState<{ x: number; y: number; name: string } | null>(null)
  const features = [
    { name: 'TRK-0412 · VIPER 21', left: '18%', top: '40%' },
    { name: 'TRK-0419 · EVER GIVEN', left: '52%', top: '62%' },
    { name: 'TRK-0426 · RAVEN 04', left: '78%', top: '28%' },
  ]
  return (
    <div className="frame" style={{ height: 140 }}>
      {features.map(f => (
        <span
          key={f.name}
          onPointerMove={e => setHover({ x: e.clientX, y: e.clientY, name: f.name })}
          onPointerLeave={() => setHover(null)}
          style={{ position: 'absolute', left: f.left, top: f.top, width: 14, height: 14, borderRadius: '50%', background: 'var(--intel-cyan)', border: '2px solid var(--color-bg-primary)', cursor: 'pointer' }}
        />
      ))}
      <span className="caption" style={{ position: 'absolute', left: 8, bottom: 6 }}>Hover a point</span>
      {hover && <Tooltip x={hover.x} y={hover.y} content={hover.name} />}
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[796,817]},itemclassificationbar:{code:`import { ItemClassificationBar } from '@kineticlogic/staresdk'

function ItemClassificationBarDemo() {
  return (
    <div className="stack" style={{ gap: 'var(--space-sm)', maxWidth: 520 }}>
      <ItemClassificationBar banner="UNCLASSIFIED" level="UNCLASSIFIED" />
      <ItemClassificationBar banner="UNCLASSIFIED//REL TO USA, FVEY" level="UNCLASSIFIED" />
      <ItemClassificationBar banner={null} />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[819,827]},classificationbanner:{code:`import { ClassificationBanner } from '@kineticlogic/staresdk'

function ClassificationBannerDemo() {
  return (
    <div className="frame" style={{ height: 120 }}>
      <ClassificationBanner enabled text="UNCLASSIFIED" background="var(--classification-unclassified-bg)" color="var(--classification-unclassified-text)" />
      <div style={{ position: 'absolute', inset: 19, display: 'flex', alignItems: 'center', justifyContent: 'center' }} className="caption">
        Application content
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[829,838]},pageheader:{code:`import { useState } from 'react'
import { AssistantButton, Avatar, Badge, ClockBadges, HomeButton, PageHeader } from '@kineticlogic/staresdk'

function HeaderActions() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <AssistantButton open={open} onToggle={() => setOpen(o => !o)} />
      <Avatar size={28} username="jdoe" firstName="Jane" lastName="Doe" />
    </>
  )
}

function PageHeaderDemo() {
  return (
    <PageHeader
      title="Track database"
      appName="OpenTrack"
      leading={<HomeButton href="#pageheader" onNavigate={() => {}} />}
      center={<ClockBadges clocks={[{ timezone: 'UTC', label: 'Zulu' }, { timezone: 'America/New_York', label: 'HQ' }]} />}
      actions={<HeaderActions />}
    >
      <Badge size="sm" uppercase color="success">Live</Badge>
    </PageHeader>
  )
}
`,file:`docs/src/demos.tsx`,lines:[852,864]},selectionbar:{code:`import { useState } from 'react'
import { TbDownload, TbFocus2, TbTable } from 'react-icons/tb'
import { Button, SelectionBar } from '@kineticlogic/staresdk'

function SelectionBarDemo() {
  const all = [{ id: 'vessels', label: 'Vessels', count: 12 }, { id: 'ports', label: 'Ports', count: 3 }]
  const [groups, setGroups] = useState(all)
  const count = groups.reduce((n, g) => n + g.count, 0)
  return (
    <div style={{ position: 'relative', height: 120 }}>
      {count === 0
        ? <Button size="sm" variant="secondary" onClick={() => setGroups(all)}>Select 15 features</Button>
        : (
          <SelectionBar
            count={count}
            groups={groups}
            onKeepGroup={id => setGroups(groups.filter(g => g.id === id))}
            onClear={() => setGroups([])}
            actions={[
              { id: 'zoom', label: 'Zoom to', icon: <TbFocus2 />, run: () => {} },
              { id: 'table', label: 'Show in table', icon: <TbTable />, run: () => {} },
              { id: 'export', label: 'Export', icon: <TbDownload />, run: () => {} },
            ]}
          />
        )}
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[899,922]},toolbar:{code:`import { useRef, useState } from 'react'
import { TbChartLine, TbPhoto, TbRuler2, TbTool, TbClock, TbStack2, TbMapPlus, TbLink } from 'react-icons/tb'
import { Flyout, Toolbar, ToolbarButton, ToolbarChip, type FlyoutItem } from '@kineticlogic/staresdk'

function ToolbarDemo() {
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [layers, setLayers] = useState(true)
  const [tool, setTool] = useState<string | null>('Measure')
  const items: FlyoutItem[] = [
    { id: 'Imagery search', label: 'Imagery search', icon: <TbPhoto />, section: 'Data' },
    { id: 'Measure', label: 'Measure', icon: <TbRuler2 />, section: 'Measure' },
    { id: 'Line of sight', label: 'Line of sight', icon: <TbChartLine />, section: 'Analyze' },
  ]
  return (
    <Toolbar
      aria-label="Workspace tools"
      start={
        <>
          <ToolbarButton size="row" icon={<TbStack2 size={13} />} label="Map Layers" pressed={layers} onClick={() => setLayers(v => !v)} />
          <ToolbarButton size="row" icon={<TbClock size={13} />} label="Timeline" pressed={false} onClick={() => {}} />
          <ToolbarButton ref={ref} size="row" icon={<TbTool size={13} />} label="Tools" menu={{ haspopup: 'menu', open }} onClick={() => setOpen(o => !o)} />
          <Flyout open={open} onClose={() => setOpen(false)} anchorRef={ref} side="below" items={items} ariaLabel="Tools" filterable filterPlaceholder="Search tools"
            onSelect={id => { setOpen(false); setTool(id) }} />
          {tool && <ToolbarChip icon={<TbRuler2 size={13} />} label={tool} onClose={() => setTool(null)} />}
        </>
      }
      end={
        <>
          <ToolbarButton size="row" icon={<TbMapPlus size={13} />} label="New map" onClick={() => {}} />
          <ToolbarButton size="row" icon={<TbLink size={13} />} label="Link views" pressed={false} onClick={() => {}} />
        </>
      }
    />
  )
}
`,file:`docs/src/demos.tsx`,lines:[866,897]},breadcrumbs:{code:`import { TbHome } from 'react-icons/tb'
import { Breadcrumbs } from '@kineticlogic/staresdk'

function BreadcrumbsDemo() {
  return (
    <Breadcrumbs
      onNavigate={() => {}}
      items={[
        { label: 'Home', href: '#', icon: <TbHome />, hideLabel: true },
        { label: 'LEDGER', href: '#' },
        { label: 'Port of Rotterdam AIS' },
      ]}
    />
  )
}
`,file:`docs/src/demos.tsx`,lines:[1314,1325]},tabs:{code:`import { useState } from 'react'
import { TbInfoCircle } from 'react-icons/tb'
import { TabPanel, Tabs } from '@kineticlogic/staresdk'

function TabsDemo() {
  const [view, setView] = useState('tracks')
  const [tab, setTab] = useState('summary')
  return (
    <div className="stack" style={{ gap: 'var(--space-lg)' }}>
      <div className="frame" style={{ borderStyle: 'solid', borderColor: 'var(--color-glass-border)' }}>
        <Tabs variant="bar" aria-label="Workspaces" value={view} onChange={setView}
          tabs={[{ id: 'sources', label: 'Sources' }, { id: 'tracks', label: 'Tracks' }, { id: 'schema', label: 'Schema' }, { id: 'audit', label: 'Audit', disabled: true }]} />
      </div>
      <div>
        <Tabs aria-label="Track detail" idPrefix="demo-detail" value={tab} onChange={setTab}
          tabs={[
            { id: 'summary', label: 'Summary', icon: <TbInfoCircle /> },
            { id: 'contacts', label: 'Contacts', count: 214 },
            { id: 'reviews', label: 'Reviews', badge: 3, badgeLabel: '3 pending' },
          ]} />
        <TabPanel id={tab} idPrefix="demo-detail" style={{ padding: 'var(--space-md) 0 0' }}>
          {tab === 'summary' && <span>VIPER 21 · air · last contact 14:02:11Z</span>}
          {tab === 'contacts' && <span className="mono">214 contacts from 3 sources</span>}
          {tab === 'reviews' && <span>3 associations wait for review.</span>}
        </TabPanel>
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[924,948]},collapsiblepanel:{code:`import { useState } from 'react'
import { TbPlus } from 'react-icons/tb'
import { Badge, Button, CollapsiblePanel, DataTable, Input, type BadgeColor, type DataTableColumn } from '@kineticlogic/staresdk'

interface Track {
  id: string
  callsign: string
  domain: 'Air' | 'Sea' | 'Land'
  status: 'live' | 'lagging' | 'stale'
  speed: number | null
  updated: number
}

const STATUS_COLOR: Record<Track['status'], BadgeColor> = { live: 'success', lagging: 'warning', stale: 'danger' }

const CALLSIGNS = ['VIPER 21', 'EVER GIVEN', 'RAVEN 04', 'MAERSK OHIO', 'HAWK 11', 'CONVOY 3', 'GHOST 7', 'NORDIC STAR', 'TALON 2', 'PATROL 9']

const TRACKS: Track[] = Array.from({ length: 48 }, (_, i) => ({
  id: \`TRK-\${String(400 + i * 7).padStart(4, '0')}\`,
  callsign: \`\${CALLSIGNS[i % CALLSIGNS.length]}\${i >= CALLSIGNS.length ? \` ·\${Math.floor(i / CALLSIGNS.length)}\` : ''}\`,
  domain: (['Air', 'Sea', 'Land'] as const)[i % 3],
  status: (['live', 'live', 'lagging', 'live', 'stale'] as const)[i % 5],
  speed: i % 9 === 4 ? null : Math.round(((i * 37) % 480) + 8),
  updated: 1_791_302_400 - i * 113,
}))

const TRACK_COLUMNS: DataTableColumn<Track>[] = [
  { key: 'id', header: 'Track', mono: true, width: 110, sortValue: t => t.id },
  { key: 'callsign', header: 'Callsign', sortValue: t => t.callsign },
  { key: 'domain', header: 'Domain', width: 90, sortValue: t => t.domain },
  { key: 'status', header: 'Status', width: 100, render: t => <Badge size="sm" uppercase color={STATUS_COLOR[t.status]}>{t.status}</Badge>, sortValue: t => t.status },
  { key: 'speed', header: 'Speed (kn)', width: 110, align: 'right', mono: true, render: t => t.speed ?? '—', sortValue: t => t.speed },
  { key: 'updated', header: 'Updated', width: 110, mono: true, render: t => new Date(t.updated * 1000).toISOString().slice(11, 19), sortValue: t => t.updated },
]

function CollapsiblePanelDemo() {
  const [q, setQ] = useState('')
  const rows = TRACKS.filter(t => t.callsign.toLowerCase().includes(q.toLowerCase())).slice(0, 5)
  return (
    <div className="stack">
      <CollapsiblePanel
        title="Sources"
        badge={String(rows.length)}
        titleActions={<Input aria-label="Search tracks" placeholder="Search" value={q} onChange={e => setQ(e.target.value)} style={{ width: 180, height: 26 }} />}
        actions={<Button size="sm" variant="secondary" icon={<TbPlus />}>Add</Button>}
      >
        <DataTable aria-label="Tracks" rows={rows} rowKey={t => t.id} columns={TRACK_COLUMNS.slice(0, 4)} empty="No tracks match the search." />
      </CollapsiblePanel>
      <CollapsiblePanel title="Retention" defaultOpen={false}>
        <span>Tracks are kept for 30 days.</span>
      </CollapsiblePanel>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[950,968]},"agent-activity":{code:`import { AgentActivity } from '@kineticlogic/staresdk'

function AgentActivityDemo() {
  return (
    <div style={{ maxWidth: 380 }}>
      <AgentActivity
        summary="Asked 2 agents, 3 tool calls"
        folded={false}
        agents={[
          {
            id: 'gis', name: 'GIS analyst', state: 'working', current: 'Querying features',
            steps: [
              { kind: 'call', label: 'Listing layers', detail: '{}' },
              { kind: 'result', label: 'Listing layers', detail: '{"layers": ["Ports", "Anchorages"]}' },
              { kind: 'call', label: 'Querying features', detail: '{"layer": "Ports"}' },
            ],
            thinking: 'The analyst wants ports near the strait.\\nPorts is the layer that holds them.\\nQuery it inside the map extent.',
          },
          { id: 'tracks', name: 'Track analyst', state: 'done', steps: [{ kind: 'call', label: 'Searching tracks', detail: '{"q": "tanker"}' }] },
        ]}
      />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[970,991]},chatlog:{code:`import { useState } from 'react'
import { ChatColorPicker, ChatLog, type ChatLogColor, type ChatLogEntry } from '@kineticlogic/staresdk'

const CHAT_DEMO: ChatLogEntry[] = [
  { id: '1', time: '2026-12-18T05:40:12Z', kind: 'event', text: 'WATCH-1 joined the log' },
  { id: '2', time: '2026-12-18T05:41:03Z', kind: 'message', text: 'Two fast boats leaving port, heading south', author: { callsign: 'HAWK', color: 'green', name: 'K. Patel' } },
  { id: '3', time: '2026-12-18T05:44:27Z', kind: 'notification', text: 'UNK 0417 entered NAI 3' },
  { id: '4', time: '2026-12-18T05:52:31Z', kind: 'message', text: 'Four hulls at 27.1421, 56.2817 moving SW', author: { callsign: 'ORCA', color: 'blue', name: 'J. Ortiz' }, places: [{ offset: 14, length: 16 }] },
]

function ChatLogDemo() {
  const [entries, setEntries] = useState(CHAT_DEMO)
  const [value, setValue] = useState('')
  const [color, setColor] = useState<ChatLogColor>('amber')
  const send = () => {
    setEntries(e => [...e, { id: String(e.length + 1), time: new Date().toISOString(), kind: 'message', text: value, author: { callsign: 'WATCH-1', color, name: 'M. Reyes' } }])
    setValue('')
  }
  return (
    <div className="stack">
      <ChatColorPicker value={color} onChange={setColor} />
      <div style={{ height: 300, maxWidth: 460, border: '1px solid var(--color-glass-border)', borderRadius: 'var(--radius-md)', background: 'var(--color-glass-bg)' }}>
        <ChatLog entries={entries} status="ready" composer={{ callsign: 'WATCH-1', color, value, onChange: setValue, onSend: send }} />
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1e3,1016]},disclosure:{code:`import { Disclosure } from '@kineticlogic/staresdk'

function DisclosureDemo() {
  return (
    <div className="stack" style={{ gap: 'var(--space-xs)' }}>
      <Disclosure label={<span className="mono">sensors (3)</span>}>
        <div className="mono" style={{ paddingLeft: 20, color: 'var(--color-text-secondary)' }}>
          <div>0: radar-north</div><div>1: ais-coastal</div><div>2: eo-tower-4</div>
        </div>
      </Disclosure>
      <Disclosure label={<span className="mono">tags (2)</span>} defaultOpen>
        <div className="mono" style={{ paddingLeft: 20, color: 'var(--color-text-secondary)' }}>
          <div>0: "fishing"</div><div>1: "dark-ship"</div>
        </div>
      </Disclosure>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1027,1042]},"resizable-side-panel":{code:`import { ResizableSidePanel } from '@kineticlogic/staresdk'

function ResizableSidePanelDemo() {
  return (
    <div style={{ display: 'flex', height: 160, border: '1px solid var(--color-glass-border)' }}>
      <div style={{ flex: 1, minWidth: 0, padding: 'var(--space-md)' }}>Graph</div>
      <ResizableSidePanel side="right" defaultPercent={35} handleLabel="Resize Sources" style={{ padding: 'var(--space-md)' }}>Sources</ResizableSidePanel>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1018,1025]},stepper:{code:`import { useState } from 'react'
import { Button, Stepper, type StepItem } from '@kineticlogic/staresdk'

function StepperDemo() {
  const ids = ['connect', 'map', 'review', 'start']
  const labels = ['Connect', 'Map fields', 'Review', 'Start']
  const [current, setCurrent] = useState(1)
  const steps: StepItem[] = ids.map((id, i) => ({ id, label: labels[i], status: i < current ? 'complete' : i === current ? 'current' : 'upcoming' }))
  return (
    <div className="stack">
      <Stepper aria-label="Onboard a source" steps={steps} onStepClick={id => setCurrent(ids.indexOf(id))} />
      <div className="row">
        <Button size="sm" variant="secondary" disabled={current === 0} onClick={() => setCurrent(c => c - 1)}>Back</Button>
        <Button size="sm" disabled={current === ids.length - 1} onClick={() => setCurrent(c => c + 1)}>Next</Button>
        <Stepper aria-label="Failed import" steps={[{ id: 'a', label: 'Upload', status: 'complete' }, { id: 'b', label: 'Validate', status: 'error' }, { id: 'c', label: 'Import', status: 'upcoming' }]} style={{ marginLeft: 'auto' }} />
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1044,1059]},sidenav:{code:`import { useState } from 'react'
import { TbX } from 'react-icons/tb'
import { Button, Disclosure, Input, ItemClassificationBar, Label, SideNav } from '@kineticlogic/staresdk'

function SideNavDemo() {
  const [open, setOpen] = useState(false)
  const [left, setLeft] = useState(false)
  return (
    <div className="row">
      <Button size="sm" onClick={() => setOpen(o => !o)}>{open ? 'Close' : 'Open'} right drawer</Button>
      <Button size="sm" variant="secondary" onClick={() => setLeft(o => !o)}>{left ? 'Close' : 'Open'} left drawer</Button>
      <span className="caption">Drag the inner edge to resize. Both stack with each other.</span>
      <SideNav open={open} side="right" ariaLabel="Track detail" storageKey="staresdk-docs:sidenav-right">
        <DrawerBody title="TRK-0412 · VIPER 21" onClose={() => setOpen(false)} />
      </SideNav>
      <SideNav open={left} side="left" width={300} ariaLabel="Layers" storageKey="staresdk-docs:sidenav-left">
        <DrawerBody title="Layers" onClose={() => setLeft(false)} />
      </SideNav>
    </div>
  )
}

function DrawerBody({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div style={{ fontFamily: 'var(--font-sans)', display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderBottom: '1px solid var(--color-glass-border)' }}>
        <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--color-accent)', flex: 1 }}>{title}</span>
        <Button variant="ghost" size="xs" icon={<TbX />} aria-label="Close" title="Close" onClick={onClose} />
      </div>
      <div style={{ padding: 'var(--space-md)', display: 'flex', flexDirection: 'column', gap: 'var(--space-md)', fontSize: 12 }}>
        <ItemClassificationBar banner="UNCLASSIFIED" level="UNCLASSIFIED" />
        <div className="field"><Label htmlFor="drawer-name">Name</Label><Input id="drawer-name" defaultValue={title} /></div>
        <Disclosure label="Details">
          <div className="mono" style={{ paddingLeft: 20, color: 'var(--color-text-secondary)' }}>lat 38.8895 · lon -77.0353</div>
        </Disclosure>
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1061,1077]},modal:{code:`import { useState } from 'react'
import { AdminModal, Button, Input, Label, Modal, Select, useToast } from '@kineticlogic/staresdk'

const REGIONS = ['Adriatic Sea', 'Baltic Sea', 'Bay of Biscay', 'Black Sea', 'English Channel', 'Gulf of Aden', 'Gulf of Guinea', 'North Sea', 'Persian Gulf', 'Red Sea', 'South China Sea', 'Strait of Malacca'].map(label => ({ value: label, label }))

function ModalDemo() {
  const [region, setRegion] = useState<string | null>(null)
  const [open, setOpen] = useState<'modal' | 'admin' | null>(null)
  const { toast } = useToast()
  return (
    <div className="row">
      <Button size="sm" onClick={() => setOpen('modal')}>Open modal</Button>
      <Button size="sm" variant="secondary" onClick={() => setOpen('admin')}>Open admin modal</Button>
      {open === 'modal' && (
        <Modal title="Rename source" onClose={() => setOpen(null)} width={420} closeOnBackdrop={false}>
          <div className="stack" style={{ padding: 'var(--space-md)' }}>
            <div className="field"><Label htmlFor="modal-name">Name</Label><Input id="modal-name" defaultValue="AIS — Channel" autoFocus /></div>
            <div className="field"><Label>Region</Label><Select searchable ariaLabel="Region" value={region} onChange={setRegion} options={REGIONS} placeholder="Pick a region" /></div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <Button size="sm" variant="secondary" onClick={() => setOpen(null)}>Cancel</Button>
              <Button size="sm" onClick={() => { setOpen(null); toast({ variant: 'success', message: 'Source renamed.' }) }}>Save</Button>
            </div>
          </div>
        </Modal>
      )}
      {open === 'admin' && (
        <AdminModal title="Create user" onClose={() => setOpen(null)}>
          <div className="stack" style={{ padding: 'var(--space-md)' }}>
            <div className="field"><Label htmlFor="admin-email">Email</Label><Input id="admin-email" type="email" placeholder="name@example.mil" /></div>
            <div className="field"><Label>Role</Label><Select ariaLabel="Role" value="operator" onChange={() => {}} options={[{ value: 'operator', label: 'Operator' }, { value: 'admin', label: 'Administrator' }]} /></div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <Button size="sm" variant="secondary" onClick={() => setOpen(null)}>Cancel</Button>
              <Button size="sm" onClick={() => setOpen(null)}>Create</Button>
            </div>
          </div>
        </AdminModal>
      )}
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1099,1133]},classifymodal:{code:`import { useState } from 'react'
import { Button, ClassifyModal, ItemClassificationBar, type ClassificationMarking, type ClassifyOptions } from '@kineticlogic/staresdk'

const CLASSIFY_OPTIONS: ClassifyOptions = {
  levels: [{ id: 'U', name: 'UNCLASSIFIED' }],
  categories: [],
  releasability: [
    { code: 'FVEY', name: 'Five Eyes' },
    { code: 'GBR', name: 'United Kingdom' },
    { code: 'CAN', name: 'Canada' },
    { code: 'AUS', name: 'Australia' },
    { code: 'NZL', name: 'New Zealand' },
  ],
  noforn: true,
  domestic: 'USA',
}

function bannerFor(m: ClassificationMarking): { banner: string | null; level: string | null } {
  const level = CLASSIFY_OPTIONS.levels.find(l => l.id === m.classification)?.name ?? null
  if (!level) return { banner: null, level: null }
  const controls = (m.restrictions ?? []).map(r => r.split(':')[1] ?? r)
  const sharing = m.sharing ?? []
  const dissem = sharing.includes('NOFORN') ? ['NOFORN'] : sharing.length ? [\`REL TO \${sharing.join(', ')}\`] : []
  return { banner: [level, ...controls, ...dissem].join('//'), level }
}

function ClassifyModalDemo() {
  const [open, setOpen] = useState(false)
  const [marking, setMarking] = useState<ClassificationMarking>({ classification: 'U', restrictions: [], sharing: ['USA', 'FVEY'] })
  const [favorites, setFavorites] = useState<ClassificationMarking[]>([{ classification: 'U', restrictions: [], sharing: [] }])
  const { banner, level } = bannerFor(marking)
  return (
    <div className="stack" style={{ maxWidth: 520 }}>
      <ItemClassificationBar banner={banner} level={level} />
      <div className="row"><Button size="sm" onClick={() => setOpen(true)}>Classify…</Button></div>
      {open && (
        <ClassifyModal
          options={CLASSIFY_OPTIONS}
          value={marking}
          favorites={favorites}
          onToggleFavorite={(m, add) => setFavorites(f => (add ? [...f, m] : f.filter(x => JSON.stringify(x) !== JSON.stringify(m))))}
          bannerFor={bannerFor}
          onConfirm={m => { setMarking(m); setOpen(false) }}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1158,1180]},draggablepopup:{code:`import { useState } from 'react'
import { TbX } from 'react-icons/tb'
import { Badge, Button, DraggablePopup } from '@kineticlogic/staresdk'

function DraggablePopupDemo() {
  const [open, setOpen] = useState(false)
  return (
    <div className="row">
      <Button size="sm" onClick={() => setOpen(o => !o)}>{open ? 'Close' : 'Open'} popup</Button>
      <span className="caption">Drag it by its header; resize from the corner.</span>
      {open && (
        <DraggablePopup
          storageKey="staresdk-docs:popup"
          title="TRK-0412"
          getDefaultPos={() => ({ x: Math.max(16, window.innerWidth - 380), y: 120 })}
          headerRight={<Button variant="ghost" size="xs" icon={<TbX />} aria-label="Close" title="Close" onClick={() => setOpen(false)} />}
        >
          <div style={{ padding: 'var(--space-md)', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
            <div className="row"><Badge size="sm" uppercase color="success">Live</Badge><Badge size="sm" color="blue">Air</Badge></div>
            <div className="mono">38.8895, -77.0353 · 412 kn</div>
            <div className="muted">Last contact 14:02:11Z from radar-north.</div>
          </div>
        </DraggablePopup>
      )}
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1182,1204]},appcard:{code:`import { TbMap2, TbPhoto, TbRadar2 } from 'react-icons/tb'
import { AppCard, useToast } from '@kineticlogic/staresdk'

function AppCardDemo() {
  const { toast } = useToast()
  const go = (href: string) => toast({ variant: 'info', message: \`Would navigate to \${href}\` })
  return (
    <div className="row" style={{ gap: 'var(--space-md)' }}>
      <AppCard label="Track DB" icon={<TbRadar2 />} href="#appcard" description="Fused tracks and their sources" onNavigate={go} />
      <AppCard label="Atlas" icon={<TbMap2 />} href="#appcard" description="Maps, layers and terrain analysis" onNavigate={go} />
      <AppCard label="Imagery" icon={<TbPhoto />} href="#appcard" description="Search and exploit imagery" disabled disabledTooltip="Ask an administrator for access" />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1208,1218]},searchinput:{code:`import { useState, type CSSProperties } from 'react'
import { SearchInput } from '@kineticlogic/staresdk'

const narrow: CSSProperties = { maxWidth: 320 }

function SearchInputDemo() {
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [compact, setCompact] = useState('maritime')
  return (
    <div className="stack" style={narrow}>
      <SearchInput aria-label="Search the catalog" placeholder="Search…" value={text} onChange={setText} onDebouncedChange={setQuery} debounceMs={300} />
      <span className="caption mono">debounced query: {JSON.stringify(query)}</span>
      <SearchInput size="sm" aria-label="Filter rows" placeholder="Filter…" value={compact} onChange={setCompact} />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1238,1249]},segmentedcontrol:{code:`import { useState } from 'react'
import { TbLayoutGrid, TbList, TbTable } from 'react-icons/tb'
import { SegmentedControl } from '@kineticlogic/staresdk'

function SegmentedControlDemo() {
  const [view, setView] = useState('grid')
  const [owner, setOwner] = useState('all')
  return (
    <div className="row" style={{ gap: 'var(--space-xl)', alignItems: 'center' }}>
      <SegmentedControl
        aria-label="View"
        value={view}
        onChange={setView}
        options={[
          { value: 'grid', icon: <TbLayoutGrid />, ariaLabel: 'Grid' },
          { value: 'list', icon: <TbList />, ariaLabel: 'List' },
          { value: 'table', icon: <TbTable />, ariaLabel: 'Table' },
        ]}
      />
      <SegmentedControl
        aria-label="Owner"
        value={owner}
        onChange={setOwner}
        options={[{ value: 'all', label: 'All' }, { value: 'mine', label: 'Mine' }, { value: 'shared', label: 'Shared' }]}
      />
      <SegmentedControl aria-label="Density" size="md" value="comfortable" onChange={() => {}} disabled
        options={[{ value: 'compact', label: 'Compact' }, { value: 'comfortable', label: 'Comfortable' }]} />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1251,1276]},itemcard:{code:`import { useState, type ReactElement } from 'react'
import { TbMap2, TbSearch, TbUsers, TbDotsVertical, TbLayoutGrid, TbList, TbLock, TbWorld } from 'react-icons/tb'
import { Badge, Button, EmptyState, ItemCard, SearchInput, SegmentedControl, useToast, type BadgeColor } from '@kineticlogic/staresdk'

interface DemoItem {
  id: string
  kind: 'layer' | 'workspace'
  title: string
  subtitle: string
  description: string
  sharing: 'public' | 'workspace' | 'private'
  owner: string
  tags: string[]
  updated: string
}

const DEMO_ITEMS: DemoItem[] = [
  {
    id: 'rotterdam', kind: 'layer', title: 'Port of Rotterdam AIS', subtitle: 'Track layer · 1,204 vessels',
    description: 'Live AIS positions for vessels inside the Port of Rotterdam approaches, refreshed from the coastal receiver network every few seconds. Includes vessel type, flag and declared destination for each track.',
    sharing: 'public', owner: 'Dana Ellis', tags: ['maritime', 'ais', 'europe', 'live', 'ports', 'netherlands'], updated: 'Updated 5m ago',
  },
  {
    id: 'baltic', kind: 'workspace', title: 'Baltic shipping picture', subtitle: 'Workspace · 6 layers',
    description: 'Shared analysis workspace for the Baltic approaches.',
    sharing: 'workspace', owner: 'Sam Okafor', tags: ['maritime', 'baltic'], updated: 'Updated 2h ago',
  },
  {
    id: 'airfields', kind: 'layer', title: 'Regional airfields', subtitle: 'Vector layer · 312 features',
    description: 'Airfield reference points with runway length and surface.',
    sharing: 'private', owner: 'Dana Ellis', tags: ['air', 'reference'], updated: 'Updated 3d ago',
  },
]

const SHARING_DEMO: Record<DemoItem['sharing'], { color: BadgeColor; icon: ReactElement }> = {
  public: { color: 'blue', icon: <TbWorld /> },
  workspace: { color: 'grey', icon: <TbUsers /> },
  private: { color: 'grey', icon: <TbLock /> },
}

function ItemCardDemo() {
  const { toast } = useToast()
  const [layout, setLayout] = useState<'row' | 'tile'>('row')
  const [text, setText] = useState('')
  const [selected, setSelected] = useState<string | null>('rotterdam')
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [favorites, setFavorites] = useState<Set<string>>(new Set(['baltic']))
  const toggle = (set: Set<string>, id: string, on: boolean) => {
    const next = new Set(set)
    if (on) next.add(id)
    else next.delete(id)
    return next
  }
  const q = text.trim().toLowerCase()
  const items = DEMO_ITEMS.filter(i => !q || i.title.toLowerCase().includes(q) || i.tags.some(t => t.includes(q)))
  return (
    <div className="stack" style={{ gap: 'var(--space-md)' }}>
      <div className="row" style={{ gap: 'var(--space-md)', alignItems: 'center' }}>
        <SearchInput aria-label="Search items" placeholder="Search…" value={text} onChange={setText} style={{ maxWidth: 280 }} />
        <SegmentedControl
          aria-label="Layout"
          value={layout}
          onChange={setLayout}
          options={[
            { value: 'row', icon: <TbList />, ariaLabel: 'List' },
            { value: 'tile', icon: <TbLayoutGrid />, ariaLabel: 'Grid' },
          ]}
        />
      </div>
      {items.length === 0 ? (
        <EmptyState icon={<TbSearch />} title="No items match this search" description="Try another word or clear the search."
          action={<Button variant="secondary" size="sm" onClick={() => setText('')}>Clear search</Button>} />
      ) : (
        <div style={layout === 'tile'
          ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 'var(--space-md)' }
          : { display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
          {items.map(i => (
            <ItemCard
              key={i.id}
              layout={layout}
              typeIcon={i.kind === 'layer' ? <TbMap2 /> : <TbLayoutGrid />}
              typeLabel={i.kind === 'layer' ? 'Layer' : 'Workspace'}
              title={i.title}
              subtitle={i.subtitle}
              description={i.description}
              badges={<Badge size="sm" uppercase color={SHARING_DEMO[i.sharing].color} icon={SHARING_DEMO[i.sharing].icon}>{i.sharing}</Badge>}
              owner={{ name: i.owner }}
              onOwnerClick={() => toast({ variant: 'info', message: \`Would show \${i.owner}'s profile\` })}
              tags={i.tags}
              onTagClick={tag => setText(tag)}
              meta={i.updated}
              actions={<Button variant="ghost" size="xs" icon={<TbDotsVertical />} aria-label={\`Actions for \${i.title}\`} title="Actions"
                onClick={() => toast({ variant: 'info', message: \`Actions for \${i.title}\` })} />}
              onClick={() => setSelected(i.id)}
              selected={selected === i.id}
              selectable
              checked={checked.has(i.id)}
              onCheckedChange={on => setChecked(c => toggle(c, i.id, on))}
              favorite={favorites.has(i.id)}
              onFavoriteChange={on => setFavorites(f => toggle(f, i.id, on))}
            />
          ))}
        </div>
      )}
      <span className="caption mono">selected: {JSON.stringify(selected)} · checked: {JSON.stringify([...checked])}</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1327,1394]},personcard:{code:`import { useState } from 'react'
import { TbLayoutGrid, TbList } from 'react-icons/tb'
import { Badge, PersonCard, SegmentedControl } from '@kineticlogic/staresdk'

const DEMO_PEOPLE = [
  { id: 'dana', name: 'Dana Ellis', position: 'Senior Analyst', organization: 'J2 Intelligence', site: 'Norfolk', skills: ['GEOINT', 'Maritime', 'AIS', 'Python', 'ArcGIS', 'Arabic'] },
  { id: 'marek', name: 'Marek Kowalski', position: 'Targeting Officer', organization: 'J3 Operations', site: 'Ramstein', skills: ['SIGINT', 'ELINT', 'Polish'] },
  { id: 'jane', name: 'Jane Doe', position: 'Data Engineer', organization: 'J6 Systems', site: 'Tampa', skills: ['Elasticsearch', 'Rust'] },
]

function PersonCardDemo() {
  const [layout, setLayout] = useState<'row' | 'tile'>('tile')
  const [selected, setSelected] = useState<string | null>('dana')
  const [skill, setSkill] = useState<string | null>(null)
  const people = DEMO_PEOPLE.filter(p => !skill || p.skills.includes(skill))
  return (
    <div className="stack" style={{ gap: 'var(--space-md)' }}>
      <div className="row" style={{ gap: 'var(--space-md)', alignItems: 'center' }}>
        <SegmentedControl
          aria-label="Layout"
          value={layout}
          onChange={setLayout}
          options={[
            { value: 'row', icon: <TbList />, ariaLabel: 'List' },
            { value: 'tile', icon: <TbLayoutGrid />, ariaLabel: 'Grid' },
          ]}
        />
        {skill && <Badge size="sm" color="grey" onRemove={() => setSkill(null)} removeLabel={\`Clear \${skill}\`}>{skill}</Badge>}
      </div>
      <div style={layout === 'tile'
        ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 'var(--space-md)' }
        : { display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
        {people.map(p => (
          <PersonCard
            key={p.id}
            layout={layout}
            name={p.name}
            position={p.position}
            organization={p.organization}
            site={p.site}
            skills={p.skills}
            onSkillClick={setSkill}
            onClick={() => setSelected(p.id)}
            selected={selected === p.id}
          />
        ))}
      </div>
      <span className="caption mono">selected: {JSON.stringify(selected)} · skill: {JSON.stringify(skill)}</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[736,776]},emptystate:{code:`import { TbUpload, TbFolderOpen } from 'react-icons/tb'
import { Button, EmptyState, useToast } from '@kineticlogic/staresdk'

function EmptyStateDemo() {
  const { toast } = useToast()
  return (
    <div className="row" style={{ gap: 'var(--space-md)', alignItems: 'stretch' }}>
      <div style={{ flex: 1, minWidth: 260, border: '1px solid var(--color-glass-border)', borderRadius: 8 }}>
        <EmptyState icon={<TbFolderOpen />} title="No items yet" description="Upload a file or create a layer to start your catalog."
          action={<Button variant="secondary" size="sm" icon={<TbUpload />} onClick={() => toast({ variant: 'info', message: 'Would open upload' })}>Upload</Button>} />
      </div>
      <div style={{ flex: 1, minWidth: 220, border: '1px solid var(--color-glass-border)', borderRadius: 8 }}>
        <EmptyState size="sm" title="No sources" description="Add one to start onboarding a feed." />
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1396,1409]},datatable:{code:`import { useState } from 'react'
import { Badge, DataTable, type BadgeColor, type DataTableColumn } from '@kineticlogic/staresdk'

interface Track {
  id: string
  callsign: string
  domain: 'Air' | 'Sea' | 'Land'
  status: 'live' | 'lagging' | 'stale'
  speed: number | null
  updated: number
}

const STATUS_COLOR: Record<Track['status'], BadgeColor> = { live: 'success', lagging: 'warning', stale: 'danger' }

const CALLSIGNS = ['VIPER 21', 'EVER GIVEN', 'RAVEN 04', 'MAERSK OHIO', 'HAWK 11', 'CONVOY 3', 'GHOST 7', 'NORDIC STAR', 'TALON 2', 'PATROL 9']

const TRACKS: Track[] = Array.from({ length: 48 }, (_, i) => ({
  id: \`TRK-\${String(400 + i * 7).padStart(4, '0')}\`,
  callsign: \`\${CALLSIGNS[i % CALLSIGNS.length]}\${i >= CALLSIGNS.length ? \` ·\${Math.floor(i / CALLSIGNS.length)}\` : ''}\`,
  domain: (['Air', 'Sea', 'Land'] as const)[i % 3],
  status: (['live', 'live', 'lagging', 'live', 'stale'] as const)[i % 5],
  speed: i % 9 === 4 ? null : Math.round(((i * 37) % 480) + 8),
  updated: 1_791_302_400 - i * 113,
}))

const TRACK_COLUMNS: DataTableColumn<Track>[] = [
  { key: 'id', header: 'Track', mono: true, width: 110, sortValue: t => t.id },
  { key: 'callsign', header: 'Callsign', sortValue: t => t.callsign },
  { key: 'domain', header: 'Domain', width: 90, sortValue: t => t.domain },
  { key: 'status', header: 'Status', width: 100, render: t => <Badge size="sm" uppercase color={STATUS_COLOR[t.status]}>{t.status}</Badge>, sortValue: t => t.status },
  { key: 'speed', header: 'Speed (kn)', width: 110, align: 'right', mono: true, render: t => t.speed ?? '—', sortValue: t => t.speed },
  { key: 'updated', header: 'Updated', width: 110, mono: true, render: t => new Date(t.updated * 1000).toISOString().slice(11, 19), sortValue: t => t.updated },
]

function DataTableDemo() {
  const [selected, setSelected] = useState<string | null>(null)
  return (
    <div className="stack" style={{ gap: 'var(--space-sm)' }}>
      <DataTable
        aria-label="Tracks"
        rows={TRACKS}
        rowKey={t => t.id}
        columns={TRACK_COLUMNS}
        maxHeight={260}
        selectedKey={selected}
        onRowClick={t => setSelected(t.id)}
        defaultSort={{ key: 'updated', direction: 'desc' }}
        empty="No tracks yet."
      />
      <span className="caption">48 rows · click a header to sort · click or press Enter on a row to select{selected ? \` · selected \${selected}\` : ''}</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1413,1431]},pagination:{code:`import { useState } from 'react'
import { Pagination } from '@kineticlogic/staresdk'

function PaginationDemo() {
  const [offset, setOffset] = useState(0)
  const total = 1284
  const limit = 50
  const [pageOffset, setPageOffset] = useState(0)
  const [pageLimit, setPageLimit] = useState(100)
  return (
    <div className="stack" style={{ gap: 'var(--space-sm)' }}>
      <Pagination offset={offset} limit={limit} total={total} itemCount={Math.min(limit, total - offset)} onOffsetChange={setOffset} />
      <Pagination offset={0} limit={25} total={null} itemCount={25} onOffsetChange={() => {}} size="sm" />
      <Pagination
        offset={pageOffset}
        limit={pageLimit}
        total={total}
        itemCount={Math.min(pageLimit, total - pageOffset)}
        onOffsetChange={setPageOffset}
        showEnds
        label="page"
        pageSizes={[50, 100, 250]}
        onLimitChange={l => { setPageLimit(l); setPageOffset(0) }}
      />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1433,1456]},attributetable:{code:`import { useMemo, useState } from 'react'
import { Badge, DataTable, sortRows, type BadgeColor, type DataTableColumn, type DataTableSort } from '@kineticlogic/staresdk'

interface Track {
  id: string
  callsign: string
  domain: 'Air' | 'Sea' | 'Land'
  status: 'live' | 'lagging' | 'stale'
  speed: number | null
  updated: number
}

const STATUS_COLOR: Record<Track['status'], BadgeColor> = { live: 'success', lagging: 'warning', stale: 'danger' }

const CALLSIGNS = ['VIPER 21', 'EVER GIVEN', 'RAVEN 04', 'MAERSK OHIO', 'HAWK 11', 'CONVOY 3', 'GHOST 7', 'NORDIC STAR', 'TALON 2', 'PATROL 9']

const TRACKS: Track[] = Array.from({ length: 48 }, (_, i) => ({
  id: \`TRK-\${String(400 + i * 7).padStart(4, '0')}\`,
  callsign: \`\${CALLSIGNS[i % CALLSIGNS.length]}\${i >= CALLSIGNS.length ? \` ·\${Math.floor(i / CALLSIGNS.length)}\` : ''}\`,
  domain: (['Air', 'Sea', 'Land'] as const)[i % 3],
  status: (['live', 'live', 'lagging', 'live', 'stale'] as const)[i % 5],
  speed: i % 9 === 4 ? null : Math.round(((i * 37) % 480) + 8),
  updated: 1_791_302_400 - i * 113,
}))

const TRACK_COLUMNS: DataTableColumn<Track>[] = [
  { key: 'id', header: 'Track', mono: true, width: 110, sortValue: t => t.id },
  { key: 'callsign', header: 'Callsign', sortValue: t => t.callsign },
  { key: 'domain', header: 'Domain', width: 90, sortValue: t => t.domain },
  { key: 'status', header: 'Status', width: 100, render: t => <Badge size="sm" uppercase color={STATUS_COLOR[t.status]}>{t.status}</Badge>, sortValue: t => t.status },
  { key: 'speed', header: 'Speed (kn)', width: 110, align: 'right', mono: true, render: t => t.speed ?? '—', sortValue: t => t.speed },
  { key: 'updated', header: 'Updated', width: 110, mono: true, render: t => new Date(t.updated * 1000).toISOString().slice(11, 19), sortValue: t => t.updated },
]

function AttributeTableDemo() {
  const [sort, setSort] = useState<DataTableSort | null>({ key: 'speed', direction: 'desc' })
  const [widths, setWidths] = useState<Record<string, number>>({})
  const [opened, setOpened] = useState<string | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [order, setOrder] = useState<string[]>(() => TRACK_COLUMNS.map(c => c.key))
  // The caller sorts (here locally, standing in for a server-side sort).
  const rows = useMemo(() => {
    const col = TRACK_COLUMNS.find(c => c.key === sort?.key)
    return sort && col?.sortValue ? sortRows(TRACKS, col.sortValue, sort.direction) : TRACKS
  }, [sort])
  const columns = useMemo(
    () => order.map(key => TRACK_COLUMNS.find(c => c.key === key)!).map(c => ({
      ...c,
      width: widths[c.key] ?? (typeof c.width === 'number' ? c.width : 180),
      ...(c.key === 'status' ? { sortable: false, sortDisabledReason: 'Status cannot be sorted' } : null),
    })),
    [widths, order],
  )
  return (
    <div className="stack" style={{ gap: 'var(--space-sm)' }}>
      <DataTable
        aria-label="Track attributes"
        rows={rows}
        rowKey={t => t.id}
        columns={columns}
        maxHeight={220}
        manualSort
        sort={sort}
        onSortChange={setSort}
        pinFirstColumn
        onColumnResize={(key, width) => setWidths(w => ({ ...w, [key]: width }))}
        onRowDoubleClick={t => setOpened(t.id)}
        headerDividers
        onColumnReorder={(key, to) => setOrder(o => { const n = o.filter(k => k !== key); n.splice(to, 0, key); return n })}
        selection={{
          isSelected: t => picked.has(t.id),
          onToggle: t => setPicked(p => { const n = new Set(p); if (n.has(t.id)) n.delete(t.id); else n.add(t.id); return n }),
          header: picked.size === 0 ? 'none' : picked.size === TRACKS.length ? 'all' : 'some',
          onToggleAll: () => setPicked(p => (p.size === TRACKS.length ? new Set() : new Set(TRACKS.map(t => t.id)))),
        }}
        style={{ maxWidth: 520 }}
      />
      <span className="caption">manualSort · pinned first column · drag a header edge to resize · drag a header to move it · double-click a row · {picked.size} selected{opened ? \` · opened \${opened}\` : ''}</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1458,1504]},tree:{code:`import { useState, type ReactNode } from 'react'
import { TbPencil, TbAnchor, TbShip, TbLink } from 'react-icons/tb'
import { Tree, useToast, type TreeNode } from '@kineticlogic/staresdk'

const TREE: TreeNode[] = [
  { id: 'base', title: 'Basemaps', children: [{ id: 'base-osm', title: 'OpenStreetMap' }, { id: 'base-sat', title: 'Satellite', disabled: true, disabledReason: 'Needs an imagery licence' }] },
  { id: 'ops', title: 'Operations', children: [
    { id: 'ops-tracks', title: 'Tracks', description: 'Live AIS and ADS-B tracks, updated every few seconds.' },
    { id: 'ops-areas', title: 'Areas of interest', children: [{ id: 'aoi-north', title: 'North sector' }, { id: 'aoi-south', title: 'South sector' }] },
  ] },
  { id: 'ref', title: 'Reference', children: [{ id: 'ref-ports', title: 'Ports', description: 'World port index.' }, { id: 'ref-airfields', title: 'Airfields' }] },
]

function ContentsTreeDemo() {
  const [hidden, setHidden] = useState(new Set(['ports']))
  const [open, setOpen] = useState(new Set(['entities', 'links']))
  const [selected, setSelected] = useState<string | null>(null)
  const { toast } = useToast()
  const flip = (set: Set<string>, id: string, on: boolean) => { const n = new Set(set); if (on) n.add(id); else n.delete(id); return n }
  const row = (id: string, title: string, icon: ReactNode, note: string): TreeNode => ({ id, title, icon, note, shown: !hidden.has(id), menu: [{ label: 'Rename', icon: <TbPencil />, onSelect: () => toast({ message: \`Rename \${title}\` }) }] })
  return (
    <Tree variant="contents" ariaLabel="Graph contents" selectable="single" selectedId={selected} onSelect={setSelected} checkedIds={new Set()} onCheckedChange={() => {}}
      expandedIds={open} onExpandedChange={(id, on) => setOpen(s => flip(s, id, on))} onShownChange={(id, on) => setHidden(s => flip(s, id, !on))}
      nodes={[
        { id: 'entities', title: 'Entities', note: '54', children: [row('vessels', 'Vessel', <TbShip />, '42'), row('ports', 'Port', <TbAnchor />, '12')] },
        { id: 'links', title: 'Links', note: '88', children: [row('calls', 'Calls at', <TbLink />, '88')] },
      ]} />
  )
}

function TreeDemo() {
  const [checked, setChecked] = useState(new Set(['ops-tracks', 'base-osm']))
  const [expanded, setExpanded] = useState(new Set(['base', 'ops']))
  const [selected, setSelected] = useState<string | null>('ops-tracks')
  const toggle = (set: Set<string>, id: string, on: boolean) => { const n = new Set(set); if (on) n.add(id); else n.delete(id); return n }
  return (
    <div className="grid-2">
      <div>
        <h4 style={{ marginTop: 0 }}>selectable="multi"</h4>
        <Tree nodes={TREE} selectable="multi" checkedIds={checked} onCheckedChange={(id, on) => setChecked(s => toggle(s, id, on))}
          expandedIds={expanded} onExpandedChange={(id, open) => setExpanded(s => toggle(s, id, open))} />
      </div>
      <div>
        <h4 style={{ marginTop: 0 }}>selectable="single"</h4>
        <Tree nodes={TREE} selectable="single" checkedIds={new Set()} onCheckedChange={() => {}} selectedId={selected} onSelect={setSelected}
          expandedIds={expanded} onExpandedChange={(id, open) => setExpanded(s => toggle(s, id, open))} />
      </div>
      <div>
        <h4 style={{ marginTop: 0 }}>variant="contents"</h4>
        <ContentsTreeDemo />
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1532,1555]},facets:{code:`import { useState } from 'react'
import { TbTag } from 'react-icons/tb'
import { Avatar, Facets } from '@kineticlogic/staresdk'

function FacetsDemo() {
  const [domain, setDomain] = useState<string[]>(['air'])
  const [owner, setOwner] = useState<string[]>([])
  const [sharing, setSharing] = useState<string[]>([])
  const flip = (set: (f: (v: string[]) => string[]) => void) => (v: string) => set(s => (s.includes(v) ? s.filter(x => x !== v) : [...s, v]))
  return (
    <div className="grid-2">
      <Facets label="Domain" icon={<TbTag />} selected={domain} onToggle={flip(setDomain)} onClear={() => setDomain([])}
        options={[{ value: 'air', label: 'Air', count: 412 }, { value: 'sea', label: 'Sea', count: 1288 }, { value: 'land', label: 'Land', count: 97 }]} />
      <Facets label="Owner" selected={owner} onToggle={flip(setOwner)} onClear={() => setOwner([])}
        options={[
          { value: 'jdoe', label: 'Jane Doe', count: 31, icon: <Avatar size={16} username="jdoe" firstName="Jane" lastName="Doe" /> },
          { value: 'mk', label: 'Marek Kowalski', count: 12, icon: <Avatar size={16} username="mk" firstName="Marek" lastName="Kowalski" /> },
        ]} />
      <Facets label="Sharing" selected={sharing} onToggle={flip(setSharing)} onClear={() => setSharing([])}
        options={[
          { value: 'private', label: 'Private', count: 18 },
          { value: 'public', label: 'Public', count: 240 },
          { value: 'mine', label: 'Shared with me', count: 36, dividerBefore: true },
        ]} />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1557,1579]},sortablelist:{code:`import { useState } from 'react'
import { SortableList } from '@kineticlogic/staresdk'

function SortableListDemo() {
  const [layers, setLayers] = useState([
    { id: 'tracks', name: 'Tracks', color: 'var(--intel-cyan)' },
    { id: 'aoi', name: 'Areas of interest', color: 'var(--intel-purple)' },
    { id: 'heat', name: 'Contact density', color: 'var(--intel-heat)' },
    { id: 'ports', name: 'Ports', color: 'var(--intel-lime)' },
  ])
  return (
    <div style={{ maxWidth: 360 }}>
      <SortableList
        items={layers}
        getId={l => l.id}
        onReorder={setLayers}
        itemLabel="layer"
        renderItem={l => (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', background: 'var(--color-glass-bg)', border: '1px solid var(--color-glass-border)', borderRadius: 'var(--radius-sm)', flex: 1 }}>
            <span style={{ width: 10, height: 10, borderRadius: 2, background: l.color }} />
            <span>{l.name}</span>
          </div>
        )}
      />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1581,1604]},virtuallist:{code:`import { VirtualList } from '@kineticlogic/staresdk'

const CONTACTS = Array.from({ length: 5000 }, (_, i) => ({ id: \`C-\${String(i + 1).padStart(5, '0')}\`, t: 1_791_302_400 + i * 7, src: ['radar-north', 'ais-coastal', 'eo-tower-4'][i % 3] }))

function VirtualListDemo() {
  return (
    <div style={{ maxWidth: 480, border: '1px solid var(--color-glass-border)', borderRadius: 'var(--radius-md)' }}>
      <VirtualList
        items={CONTACTS}
        rowHeight={28}
        maxHeight={200}
        ariaLabel="Contacts"
        getKey={c => c.id}
        emptyState="No contacts."
        renderRow={c => (
          <div className="mono" style={{ height: 28, display: 'flex', alignItems: 'center', gap: 16, padding: '0 10px', borderBottom: '1px solid var(--color-glass-border)', fontSize: 12 }}>
            <span>{c.id}</span>
            <span className="muted">{new Date(c.t * 1000).toISOString().slice(11, 19)}Z</span>
            <span className="muted">{c.src}</span>
          </div>
        )}
      />
      <div className="caption" style={{ padding: '4px 10px' }}>5,000 rows, only the visible window rendered.</div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1608,1629]},contextmenu:{code:`import { useState } from 'react'
import { TbFocus2, TbMap2, TbShare, TbTrash } from 'react-icons/tb'
import { ContextMenu, ContextMenuItem, useToast } from '@kineticlogic/staresdk'

function ContextMenuDemo() {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const { toast } = useToast()
  const act = (message: string) => () => { setMenu(null); toast({ variant: 'info', message }) }
  return (
    <div
      className="frame"
      style={{ height: 140, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'context-menu' }}
      onContextMenu={e => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY }) }}
    >
      <span className="caption">Right-click here (long-press on touch)</span>
      {menu && (
        <ContextMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)} ariaLabel="Track actions" header="TRK-0412">
          <ContextMenuItem onClick={act('Following TRK-0412.')}><TbFocus2 /> Follow</ContextMenuItem>
          <ContextMenuItem onClick={act('Copied coordinates.')}><TbMap2 /> Copy coordinates</ContextMenuItem>
          <ContextMenuItem disabled onClick={() => {}}><TbShare /> Share (no recipients)</ContextMenuItem>
          <ContextMenuItem danger onClick={act('Dropped TRK-0412.')}><TbTrash /> Drop track</ContextMenuItem>
        </ContextMenu>
      )}
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1686,1707]},popover:{code:`import { useRef, useState } from 'react'
import { Button, Checkbox, Popover } from '@kineticlogic/staresdk'

function PopoverDemo() {
  const anchor = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const [labels, setLabels] = useState(true)
  return (
    <div>
      <span ref={anchor} style={{ display: 'inline-block' }}>
        <Button size="sm" variant="secondary" onClick={() => setOpen(o => !o)}>Layer options</Button>
      </span>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={anchor} ariaLabel="Layer options" minWidth={200} style={{ padding: 'var(--space-sm)' }}>
        <Checkbox label="Show labels" checked={labels} onChange={setLabels} />
      </Popover>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1633,1647]},checkbox:{code:`import { useState } from 'react'
import { Checkbox } from '@kineticlogic/staresdk'

function CheckboxDemo() {
  const [a, setA] = useState(true)
  const [b, setB] = useState(false)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
      <Checkbox label="Show empty fields" checked={a} onChange={setA} />
      <Checkbox label="Some rows selected" checked={false} indeterminate onChange={() => {}} />
      <Checkbox label="Locked" checked={b} disabled onChange={setB} />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1649,1659]},radiogroup:{code:`import { useState } from 'react'
import { RadioGroup } from '@kineticlogic/staresdk'

function RadioGroupDemo() {
  const [path, setPath] = useState<string | null>('existing')
  const [clearance, setClearance] = useState<string | null>('S')
  const [view, setView] = useState<string | null>('map')
  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <RadioGroup ariaLabel="Layer source" label="Layer source" value={path} onChange={setPath}
        options={[
          { value: 'existing', label: 'Use an existing layer' },
          { value: 'template', label: 'Create from template' },
          { value: 'import', label: 'Import a file', disabled: true },
        ]} />
      <RadioGroup ariaLabel="Clearance" label="Clearance" value={clearance} onChange={setClearance}
        options={[
          { value: 'none', label: 'None' },
          { value: 'U', label: 'Unclassified', description: 'U' },
          { value: 'C', label: 'Confidential', description: 'C' },
          { value: 'S', label: 'Secret', description: 'S' },
        ]} />
      <RadioGroup ariaLabel="View" label="View" orientation="horizontal" size="sm" value={view} onChange={setView}
        options={[{ value: 'map', label: 'Map' }, { value: 'split', label: 'Split' }, { value: 'table', label: 'Table' }]} />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1661,1684]},flyout:{code:`import { useRef, useState } from 'react'
import { TbChartLine, TbDownload, TbPolygon, TbRuler2, TbTool } from 'react-icons/tb'
import { Button, Flyout, useToast, type FlyoutItem } from '@kineticlogic/staresdk'

function FlyoutDemo() {
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [favs, setFavs] = useState(new Set(['measure']))
  const { toast } = useToast()
  const items: FlyoutItem[] = [
    { id: 'measure', label: 'Measure', icon: <TbRuler2 />, shortcut: 'M', hint: 'Distance and bearing' },
    { id: 'draw', label: 'Draw area', icon: <TbPolygon />, shortcut: 'A', hint: 'Polygon or circle' },
    { id: 'los', label: 'Line of sight', icon: <TbChartLine />, hint: 'Terrain profile between two points' },
    { id: 'export', label: 'Export view', icon: <TbDownload />, disabled: true, disabledReason: 'Select at least one layer' },
  ].map(i => ({ ...i, favourite: favs.has(i.id) }))
  return (
    <div ref={ref} style={{ display: 'inline-block' }}>
      <Button size="sm" variant="secondary" icon={<TbTool />} onClick={() => setOpen(o => !o)} aria-expanded={open}>Tools</Button>
      <Flyout
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={ref}
        items={items}
        ariaLabel="Tools"
        filterable
        filterPlaceholder="Filter tools"
        onSelect={id => { setOpen(false); toast({ variant: 'info', message: \`Selected \${id}.\` }) }}
        onToggleFavourite={id => setFavs(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })}
      />
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1709,1736]},toast:{code:`import { TbTrash } from 'react-icons/tb'
import { Button, useToast } from '@kineticlogic/staresdk'

function ToastDemo() {
  const { toast, confirm } = useToast()
  return (
    <div className="row">
      <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'success', message: 'Source saved.' })}>Success</Button>
      <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'info', message: 'A new schema version is available.', action: { label: 'View', onClick: () => {} } })}>Info</Button>
      <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'warning', message: 'Feed lag is above 30 seconds.' })}>Warning</Button>
      <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'error', title: 'Layer ingest failed', message: 'The file has no geometry column.' })}>Error</Button>
      <Button
        size="sm"
        variant="danger"
        icon={<TbTrash />}
        onClick={async () => {
          const ok = await confirm('Delete source "AIS — Channel"? Its tracks stay in the database.', { title: 'Delete source', confirmLabel: 'Delete' })
          toast({ variant: ok ? 'success' : 'info', message: ok ? 'Source deleted (demo).' : 'Kept the source.' })
        }}
      >
        Confirm…
      </Button>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1738,1759]},mdtext:{code:`import { MDText } from '@kineticlogic/staresdk'

const ARTICLE = \`# Track association

A **contact** joins a track when it falls inside the track's *gate*. Read more in the [operator guide](#mdtext).

## Inputs

| Field | Unit | Notes |
|---|---|---|
| \\\`gate_m\\\` | metres | distance from the predicted position |
| \\\`max_age_s\\\` | seconds | older tracks are closed |

- [x] Radar and AIS sources
- [ ] EO cueing
- ~~Manual association~~ (retired)

> Associations below 0.6 confidence wait for review.

\\\`\\\`\\\`json
{ "gate_m": 2500, "max_age_s": 300 }
\\\`\\\`\\\`

\\\`\\\`\\\`mermaid
flowchart LR
  C[Contact] --> G{Inside gate?}
  G -- yes --> U[Update track]
  G -- no --> N[New track]
\\\`\\\`\\\`
\`

function MDTextDemo() {
  return <div style={{ maxWidth: 720 }}><MDText markdown={ARTICLE} /></div>
}
`,file:`docs/src/demos.tsx`,lines:[1792,1794]},profilechart:{code:`import { ProfileChart } from '@kineticlogic/staresdk'

const PROFILE = Array.from({ length: 91 }, (_, i) => {
  const d = i * 200
  const h = 180 + 120 * Math.sin(i / 9) + 70 * Math.sin(i / 3.3) + (i > 40 && i < 52 ? 90 * Math.sin(((i - 40) / 12) * Math.PI) : 0)
  return { distance_m: d, height_m: i >= 66 && i <= 69 ? null : Math.round(h) }
})

function ProfileChartDemo() {
  return (
    <div style={{ maxWidth: 760 }}>
      <ProfileChart
        aria-label="Terrain profile from the observer to the target"
        samples={PROFILE}
        sightLine={[{ distance_m: 0, height_m: 330 }, { distance_m: 18000, height_m: 240 }]}
        obstruction={{ distance_m: 9200, height_m: 284 }}
        height={180}
      />
      <span className="caption">The gap between 13.2 and 13.8 km is a run of <code>null</code> heights (no data).</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1802,1815]},timeline:{code:`import { useState } from 'react'
import { Timeline, type TimelineEntry } from '@kineticlogic/staresdk'

const TIMELINE: TimelineEntry[] = [
  { id: 'ex-baltops', label: 'BALTOPS exercise', start: '2026-06-02', end: '2026-06-20', tone: 'info', meta: 'Exercise' },
  { id: 'dep-1', label: 'Carrier strike group deployment', start: '2026-02-10', end: '2026-08-28', tone: 'accent', meta: 'Deployment' },
  { id: 'port-1', label: 'Port visit, Gdynia', start: '2026-06-24', meta: 'Port call' },
  { id: 'rep-1', label: 'Assessment published', start: '2026-09-15', tone: 'neutral', meta: 'Report' },
  { id: 'inc-1', label: 'GNSS interference reported', start: '2026-04-03', tone: 'warning', meta: 'Incident' },
  { id: 'inc-2', label: 'Cable damage, Gulf of Finland', start: '2025-12-25', tone: 'warning', meta: 'Incident' },
  { id: 'ex-2', label: 'Northern Coasts', start: '2026-09-08', end: '2026-09-26', tone: 'info', meta: 'Exercise' },
  { id: 'sur-1', label: 'Survey vessel loitering', start: '2026-01-14', end: '2026-03-02', tone: 'warning', meta: 'Activity' },
  { id: 'dep-2', label: 'Patrol rotation', start: '2026-10-01', end: '2027-03-31', tone: 'accent', meta: 'Deployment' },
  { id: 'rep-2', label: 'Quarterly summary', start: '2026-12-19', tone: 'neutral', meta: 'Report' },
  { id: 'port-2', label: 'Port visit, Tallinn', start: '2026-11-06', meta: 'Port call' },
  { id: 'ex-3', label: 'Cold Response', start: '2027-03-02', end: '2027-03-20', tone: 'info', meta: 'Exercise' },
]

function TimelineDemo() {
  const [selected, setSelected] = useState<string | null>('ex-baltops')
  const entry = TIMELINE.find(e => e.id === selected)
  return (
    <div className="stack" style={{ gap: 'var(--space-sm)' }}>
      <Timeline aria-label="Activity timeline" entries={TIMELINE} selectedId={selected} onSelect={setSelected} />
      <span className="caption">{entry ? \`Selected: \${entry.label}\` : 'Nothing selected'}. Drag to pan, wheel or pinch to zoom; arrow keys move between entries.</span>
      <div style={{ maxWidth: 360 }}>
        <Timeline aria-label="Empty timeline" entries={[]} emptyTitle="No dated entries" />
      </div>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1832,1844]},playbacktimeline:{code:`import { useEffect, useRef, useState } from 'react'
import { PlaybackTimeline, advanceSelection } from '@kineticlogic/staresdk'

const PT_START = Date.UTC(2026, 9, 1)

const PT_END = Date.UTC(2026, 9, 4)

const PT_COUNTS = Array.from({ length: 72 }, (_, i) => Math.round(20 + 18 * Math.sin((i / 24) * Math.PI * 2 - 1.2) + ((i * 7) % 5)))

const PT_EVENTS = [5, 17.5, 26, 31, 49.25, 58, 66.5].map(h => PT_START + h * 3_600_000)

function PlaybackTimelineDemo() {
  const extent = { start: PT_START, end: PT_END }
  const [range, setRange] = useState({ start: PT_START + 6 * 3_600_000, end: PT_START + 9 * 3_600_000 })
  const [playing, setPlaying] = useState(false)
  const [step, setStep] = useState(15 * 60_000)
  // The caller's clock: one step a second while playing, stopping at the end. The step is worked
  // out from the current range, outside any state updater (updaters stay pure).
  const rangeRef = useRef(range)
  useEffect(() => {
    rangeRef.current = range
  }, [range])
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => {
      const next = advanceSelection(rangeRef.current, step, 1, extent)
      setRange(next.selection)
      if (next.atEdge) setPlaying(false)
    }, 1000)
    return () => clearInterval(id)
  }, [playing, step]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="stack" style={{ gap: 'var(--space-sm)' }}>
      <PlaybackTimeline
        aria-label="Playback timeline"
        extent={extent}
        selection={range}
        onSelectionChange={setRange}
        playing={playing}
        onPlayingChange={setPlaying}
        onStep={dir => setRange(r => advanceSelection(r, step, dir, extent).selection)}
        step={step}
        onStepChange={setStep}
        live={range.end >= PT_END}
        resizable
        lanes={[
          { id: 'ships', label: 'Ships (AIS)', density: { start: PT_START, end: PT_END, counts: PT_COUNTS } },
          { id: 'aircraft', label: 'Aircraft (ADS-B)', tone: 'info', density: { start: PT_START, end: PT_END, counts: PT_COUNTS.map((c, i) => (i % 24 < 6 ? 0 : Math.round(c / 2))) } },
          { id: 'events', label: 'Events of interest', tone: 'warning', instants: PT_EVENTS },
          { id: 'video', label: 'FMV recording', tone: 'neutral', loading: true },
        ]}
      />
      <span className="caption">Drag the range or its handles; press elsewhere on the plot to scrub. Play advances one step a second; at the end of the extent the range is live. Drag the top edge to make it taller.</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1852,1896]},recordtable:{code:`import { useState } from 'react'
import { Toggle, RecordTable, type RecordRow } from '@kineticlogic/staresdk'

const RECORDS: RecordRow[] = [
  {
    id: 's1',
    value: { source_track_key: '366000001', name: 'ALPHA', position: { latitude: 32.71, longitude: -117.17 }, kinematics: { speed_mps: 7.4 } },
    before: { source_track_key: '366000001', position: { latitude: 32.71, longitude: -117.17 }, kinematics: { speed_mps: 7.1 }, raw: 'AIVDM' },
  },
  {
    id: 's2',
    value: { source_track_key: '366000002', name: 'BRAVO', position: { latitude: 32.69, longitude: -117.2 }, kinematics: { speed_mps: 0 } },
    before: { source_track_key: '366000002', name: 'BRAVO', position: { latitude: 32.69, longitude: -117.2 }, kinematics: { speed_mps: 0 } },
  },
  { id: 's3', dropped: 'dropped by Filter: drop_if matched' },
]

function RecordTableDemo() {
  const [selected, setSelected] = useState<string | null>('s1')
  const [changes, setChanges] = useState(true)
  return (
    <div className="stack" style={{ gap: 'var(--space-sm)' }}>
      <Toggle size="sm" value={changes} onChange={setChanges} aria-label="Show changes" />
      <div style={{ maxHeight: 200, overflow: 'auto', border: '1px solid var(--color-glass-border)' }}>
        <RecordTable aria-label="Samples after the Map" rows={RECORDS} showChanges={changes} pinned={['source_track_key']} selectedId={selected} onRowClick={setSelected} />
      </div>
      <span className="caption">Selected: {selected}. Tinted cells were added or changed; struck-through ones were removed.</span>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1912,1924]},tray:{code:`import { useState } from 'react'
import { Badge, Tray, RecordTable, type RecordRow } from '@kineticlogic/staresdk'

const RECORDS: RecordRow[] = [
  {
    id: 's1',
    value: { source_track_key: '366000001', name: 'ALPHA', position: { latitude: 32.71, longitude: -117.17 }, kinematics: { speed_mps: 7.4 } },
    before: { source_track_key: '366000001', position: { latitude: 32.71, longitude: -117.17 }, kinematics: { speed_mps: 7.1 }, raw: 'AIVDM' },
  },
  {
    id: 's2',
    value: { source_track_key: '366000002', name: 'BRAVO', position: { latitude: 32.69, longitude: -117.2 }, kinematics: { speed_mps: 0 } },
    before: { source_track_key: '366000002', name: 'BRAVO', position: { latitude: 32.69, longitude: -117.2 }, kinematics: { speed_mps: 0 } },
  },
  { id: 's3', dropped: 'dropped by Filter: drop_if matched' },
]

function TrayDemo() {
  const [open, setOpen] = useState(true)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 320, border: '1px solid var(--color-glass-border)' }}>
      <div style={{ flex: 1, minHeight: 0, display: 'grid', placeItems: 'center', color: 'var(--text-muted)', fontSize: 12 }}>The workspace gives way to the tray.</div>
      <Tray aria-label="Samples" title="Samples · Map" open={open} onOpenChange={setOpen} height={160} minHeight={80} maxHeight={260}
        actions={<Badge size="sm">3</Badge>}>
        <RecordTable aria-label="Samples after the Map" rows={RECORDS} pinned={['source_track_key']} />
      </Tray>
    </div>
  )
}
`,file:`docs/src/demos.tsx`,lines:[1926,1937]},timeserieschart:{code:`import 'uplot/dist/uPlot.min.css'
import { useMemo } from 'react'
import { TimeSeriesChart } from '@kineticlogic/staresdk/chart'

export function TimeSeriesChartDemo() {
  const { times, contacts, rejected, lag } = useMemo(() => {
    const start = 1_791_302_400
    const times: number[] = []
    const contacts: (number | null)[] = []
    const rejected: (number | null)[] = []
    const lag: (number | null)[] = []
    for (let i = 0; i < 120; i++) {
      times.push(start + i * 60)
      const base = 420 + 160 * Math.sin(i / 14) + 40 * Math.sin(i / 3)
      contacts.push(i >= 70 && i < 76 ? null : Math.round(base))
      rejected.push(i >= 70 && i < 76 ? null : Math.round(18 + 12 * Math.abs(Math.sin(i / 7))))
      lag.push(Math.round(4 + 3 * Math.abs(Math.sin(i / 11)) + (i > 90 ? (i - 90) * 0.9 : 0)))
    }
    return { times, contacts, rejected, lag }
  }, [])
  return (
    <div className="stack">
      <TimeSeriesChart
        aria-label="Ingest rate over the last two hours"
        times={times}
        unit="/min"
        series={[{ label: 'Contacts', values: contacts, tone: 'accent' }, { label: 'Rejected', values: rejected, tone: 'danger' }]}
      />
      <TimeSeriesChart aria-label="Feed lag" times={times} unit=" s" height={90} series={[{ label: 'Lag', values: lag, tone: 'warning' }]} />
    </div>
  )
}
`,file:`docs/src/views.tsx`,lines:[26,53]},graphview:{code:`import { useRef, useState } from 'react'
import { TbDownload, TbFocusCentered, TbMinus, TbPlus, TbSelect } from 'react-icons/tb'
import { SegmentedControl, ToolbarButton, useToast } from '@kineticlogic/staresdk'
import { GraphView, type GraphViewHandle, type GraphViewLayout, type GraphViewLegendItem, type GraphViewLink, type GraphViewNode } from '@kineticlogic/staresdk/graph-view'

const VESSELS = ['Arctic Dawn', 'Baltic Star', 'Coral Reef', 'Delta Queen', 'Ebb Tide', 'Fair Wind', 'Gulf Runner', 'Harbor Light']

const MEETINGS = 6

const VESSEL_COLOR = '#4FA3D9'

const MEETING_COLOR = '#E0A33A'

const NETWORK_NODES: GraphViewNode[] = [
  ...VESSELS.map((label, i) => ({ id: \`v\${i}\`, label, color: VESSEL_COLOR })),
  ...Array.from({ length: MEETINGS }, (_, i) => ({ id: \`m\${i}\`, label: \`Meeting \${i + 1}\`, sublabel: 'stop', color: MEETING_COLOR, size: 16, dimmed: i > 3 })),
]

const NETWORK_LINKS: GraphViewLink[] = Array.from({ length: MEETINGS }, (_, i) => [
  { id: \`m\${i}a\`, source: \`v\${i % VESSELS.length}\`, target: \`m\${i}\`, dimmed: i > 3, directed: true, label: i === 0 ? 'first seen' : undefined },
  { id: \`m\${i}b\`, source: \`v\${(i * 3 + 1) % VESSELS.length}\`, target: \`m\${i}\`, dimmed: i > 3, ended: i === 2 },
]).flat()

const LEGEND: GraphViewLegendItem[] = [{ label: 'Vessel', color: VESSEL_COLOR }, { label: 'Meeting', color: MEETING_COLOR }, { label: 'Took part in', color: '#7f8fa3', line: true }]

export function GraphViewDemo() {
  const [selected, setSelected] = useState<string[]>(['v1'])
  const [layout, setLayout] = useState<GraphViewLayout>('network')
  const [box, setBox] = useState(false)
  const view = useRef<GraphViewHandle>(null)
  const { toast } = useToast()
  const save = async () => {
    try {
      const url = URL.createObjectURL(await view.current!.toPng('all', LEGEND))
      Object.assign(document.createElement('a'), { href: url, download: 'vessel-meetings.png' }).click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (error) {
      toast({ variant: 'error', message: error instanceof Error ? error.message : 'The picture could not be made.' })
    }
  }
  return (
    <div className="stack" style={{ gap: 'var(--space-sm)' }}>
      <div className="row">
      <SegmentedControl aria-label="Layout" value={layout} onChange={setLayout}
        options={[{ value: 'network', label: 'Network' }, { value: 'hierarchy', label: 'Hierarchy' }, { value: 'rings', label: 'Rings' }]} />
        <ToolbarButton size="row" icon={<TbSelect />} label="Box select" pressed={box} onClick={() => setBox(on => !on)} />
        <ToolbarButton size="row" icon={<TbPlus />} label="Zoom in" onClick={() => view.current?.zoomBy(1.4)} />
        <ToolbarButton size="row" icon={<TbMinus />} label="Zoom out" onClick={() => view.current?.zoomBy(1 / 1.4)} />
        <ToolbarButton size="row" icon={<TbFocusCentered />} label="Fit" onClick={() => view.current?.fit()} />
        <ToolbarButton size="row" icon={<TbDownload />} label="PNG" onClick={() => void save()} />
      </div>
      <GraphView ref={view} aria-label="Vessel meetings" nodes={NETWORK_NODES} links={NETWORK_LINKS} layout={layout} centerId={selected[0]} tool={box ? 'box' : 'pan'}
        selectionColor="#ffd400" selectedIds={selected} onSelect={setSelected} style={{ height: 440 }} />
      <span className="caption">
        {selected.length} selected. Blue nodes are vessels, amber ones the meetings that link them; the faded meetings are outside the time range.
      </span>
    </div>
  )
}
`,file:`docs/src/views.tsx`,lines:[74,107]},flowcanvas:{code:`import '@xyflow/react/dist/style.css'
import { useCallback, useState } from 'react'
import { TbArrowsShuffle, TbPlugConnected, TbStack2 } from 'react-icons/tb'
import { addEdge, applyEdgeChanges, applyNodeChanges, Handle, Position, type Connection, type EdgeChange, type NodeChange, type NodeProps } from '@xyflow/react'
import { Button } from '@kineticlogic/staresdk'
import { FlowCanvas, type FlowCanvasEdge, type FlowCanvasNode, type FlowPaletteItem } from '@kineticlogic/staresdk/flow-canvas'

type StepKind = 'source' | 'transform' | 'output'

const STEP_RANK: Record<StepKind, number> = { source: 0, transform: 1, output: 2 }

function StepNode({ data, selected }: NodeProps) {
  const d = data as { label: string; kind: StepKind }
  return (
    <div style={{
      minWidth: 128, padding: '6px 10px', borderRadius: 'var(--radius-md)', fontSize: 12,
      background: 'var(--color-bg-secondary)', color: 'var(--color-text-primary)',
      border: \`1px solid \${selected ? 'var(--color-accent)' : 'var(--border-strong)'}\`,
    }}>
      {d.kind !== 'source' && <Handle type="target" position={Position.Left} />}
      <div style={{ fontSize: 9, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>{d.kind}</div>
      {d.label}
      {d.kind !== 'output' && <Handle type="source" position={Position.Right} />}
    </div>
  )
}

const STEP_TYPES = { step: StepNode }

const PALETTE: FlowPaletteItem[] = [
  { type: 'source', label: 'UDP listener', description: 'A transport and a codec', icon: <TbPlugConnected />, group: 'Source' },
  { type: 'transform', label: 'Rename fields', description: 'Rename, remap, classify', icon: <TbArrowsShuffle />, group: 'Transform' },
  { type: 'output', label: 'Track layer', description: 'A feature or track layer', icon: <TbStack2 />, group: 'Output' },
]

const START_NODES: FlowCanvasNode[] = [
  { id: 'n1', type: 'step', position: { x: 0, y: 40 }, data: { kind: 'source', label: 'UDP · JSON' } },
  { id: 'n2', type: 'step', position: { x: 220, y: 40 }, data: { kind: 'transform', label: 'Rename fields' } },
  { id: 'n3', type: 'step', position: { x: 440, y: 40 }, data: { kind: 'output', label: 'Tracks · TRACK' } },
]

const START_EDGES: FlowCanvasEdge[] = [
  { id: 'n1-n2', source: 'n1', target: 'n2' },
  { id: 'n2-n3', source: 'n2', target: 'n3' },
]

export function FlowCanvasDemo() {
  const [nodes, setNodes] = useState<FlowCanvasNode[]>(START_NODES)
  const [edges, setEdges] = useState<FlowCanvasEdge[]>(START_EDGES)
  const [readOnly, setReadOnly] = useState(false)
  const kindOf = useCallback((id: string) => (nodes.find(n => n.id === id)?.data as { kind: StepKind } | undefined)?.kind, [nodes])
  return (
    <div className="stack" style={{ gap: 'var(--space-sm)' }}>
      <FlowCanvas
        aria-label="Feed" height={320} nodes={nodes} edges={edges} nodeTypes={STEP_TYPES}
        palette={PALETTE} readOnly={readOnly} minimap
        onNodesChange={(ch: NodeChange[]) => setNodes(ns => applyNodeChanges(ch, ns))}
        onEdgesChange={(ch: EdgeChange[]) => setEdges(es => applyEdgeChanges(ch, es))}
        onConnect={(c: Connection) => setEdges(es => addEdge(c, es))}
        isValidConnection={c => {
          const a = kindOf(c.source), b = kindOf(c.target)
          if (!a || !b) return false
          return STEP_RANK[b] === STEP_RANK[a] + 1 || (a === 'transform' && b === 'transform')
        }}
        onDropNode={(type, position) => setNodes(ns => [...ns, {
          id: \`n\${Date.now()}\`, type: 'step', position, data: { kind: type as StepKind, label: \`New \${type}\` },
        }])}
      />
      <span className="caption">
        Drag a step from the palette (or focus it and press Enter), connect source → transform → output, select and press
        Delete to remove. <Button size="sm" variant="ghost" onClick={() => setReadOnly(r => !r)}>{readOnly ? 'Edit' : 'Read only'}</Button>
      </span>
    </div>
  )
}
`,file:`docs/src/views.tsx`,lines:[147,175]},mapview:{code:`import 'maplibre-gl/dist/maplibre-gl.css'
import { useState } from 'react'
import { TbFocusCentered } from 'react-icons/tb'
import { Badge, Button } from '@kineticlogic/staresdk'
import { MapView, type MapArea, type MapLine, type MapPoint } from '@kineticlogic/staresdk/map-view'

const COUNTRIES = 'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_110m_admin_0_countries.geojson'

const POINTS: MapPoint[] = [
  { id: 'viper', latitude: 36.2, longitude: -5.6, color: '#1FCFE8', label: 'TRK-0412 · VIPER 21' },
  { id: 'ever', latitude: 35.9, longitude: 14.5, color: '#FF6A3D', label: 'TRK-0419 · EVER GIVEN' },
  { id: 'raven', latitude: 37.9, longitude: 23.7, color: '#9FE870', label: 'TRK-0426 · RAVEN 04' },
  { id: 'maersk', latitude: 31.3, longitude: 32.3, color: '#7C5CFA', label: 'TRK-0433 · MAERSK OHIO' },
  { id: 'hawk', latitude: 41.0, longitude: 28.9, color: '#1FCFE8', label: 'TRK-0440 · HAWK 11' },
]

const LINES: MapLine[] = [
  { id: 'ever-trail', color: '#FF6A3D', coordinates: [[3.0, 37.4], [8.5, 37.6], [11.4, 36.9], [14.5, 35.9]] },
  { id: 'maersk-trail', color: '#7C5CFA', dashed: true, coordinates: [[25.0, 34.0], [28.6, 32.8], [32.3, 31.3]] },
]

const AREAS: MapArea[] = [
  { id: 'patrol-box', color: '#1FCFE8', rings: [[[12.0, 36.0], [16.0, 36.0], [16.0, 38.5], [12.0, 38.5], [12.0, 36.0]]] },
]

export function MapViewDemo() {
  const [selected, setSelected] = useState<string | null>(null)
  const [fit, setFit] = useState(0)
  const point = POINTS.find(p => p.id === selected)
  return (
    <div className="stack" style={{ gap: 'var(--space-sm)' }}>
      <MapView aria-label="Tracks in the Mediterranean" height={340} outlines={COUNTRIES} points={POINTS} lines={LINES} areas={AREAS}
        selectedId={selected} onSelect={setSelected} fitKey={fit} />
      <div className="row">
        <Button size="sm" variant="secondary" icon={<TbFocusCentered />} onClick={() => setFit(f => f + 1)}>Fit to tracks</Button>
        {point ? <Badge size="sm" color="blue">{point.label}</Badge> : <span className="caption">Click a point to select it.</span>}
      </div>
    </div>
  )
}
`,file:`docs/src/views.tsx`,lines:[199,213]},notebookoutput:{code:`import { NotebookOutput, type NotebookOutputData } from '@kineticlogic/staresdk/notebook-output'

const COUNTRIES = 'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_110m_admin_0_countries.geojson'

const PORTS = [['Rotterdam', 412, 4.05, 51.95], ['Antwerp', 375, 4.35, 51.27], ['Hamburg', 338, 9.97, 53.54], ['Valencia', 301, -0.32, 39.44], ['Piraeus', 264, 23.62, 37.94]] as const

const OUTPUTS: NotebookOutputData[] = [
  { output_type: 'stream', name: 'stdout', text: 'Fetched 1,204 records\\n' },
  {
    output_type: 'execute_result', execution_count: 3, metadata: { 'application/vnd.dataresource+json': { total_rows: 12345 } },
    data: { 'application/vnd.dataresource+json': { schema: { fields: [{ name: 'port' }, { name: 'calls' }] }, data: PORTS.map(([port, calls]) => ({ port, calls })) }, 'text/plain': 'port calls' },
  },
  {
    output_type: 'display_data', metadata: {},
    data: { 'application/vnd.vegalite.v5+json': { width: 'container', height: 180, data: { values: PORTS.map(([port, calls]) => ({ port, calls })) }, mark: 'bar', encoding: { x: { field: 'port', type: 'nominal', sort: '-y' }, y: { field: 'calls', type: 'quantitative' } } } },
  },
  {
    output_type: 'display_data', metadata: {},
    data: { 'application/geo+json': { type: 'FeatureCollection', features: PORTS.map(([port, , lon, lat]) => ({ type: 'Feature', id: port, geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { port } })) } },
  },
  { output_type: 'error', ename: 'ZeroDivisionError', evalue: 'division by zero', traceback: ['Cell In[4], line 1', '----> 1 1/0', 'ZeroDivisionError: division by zero'] },
]

export function NotebookOutputDemo() {
  return (
    <div className="stack" style={{ gap: 0, border: '1px solid var(--color-glass-border)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
      {OUTPUTS.map((output, i) => <NotebookOutput key={i} output={output} outlines={COUNTRIES} />)}
    </div>
  )
}
`,file:`docs/src/views.tsx`,lines:[235,241]},codeeditor:{code:`import { useMemo, useState } from 'react'
import { CodeEditor, type CodeEditorDiagnostic } from '@kineticlogic/staresdk/code-editor'

const CONFIG = \`{
  "name": "ais-coastal",
  "kind": "udp",
  "port": 80,
  "format": "nmea",
  "gate_m": 2500
}\`

export function CodeEditorDemo() {
  const [value, setValue] = useState(CONFIG)
  const diagnostics = useMemo<CodeEditorDiagnostic[]>(() => {
    const line = value.split('\\n').findIndex(l => /"port":\\s*80\\b/.test(l))
    return line >= 0 ? [{ line: line + 1, message: 'Port 80 needs root on most hosts', severity: 'warning' }] : []
  }, [value])
  const [template, setTemplate] = useState(POPUP_TEMPLATE)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)' }}>
      <CodeEditor aria-label="Source config" language="json" value={value} onChange={setValue} diagnostics={diagnostics} minHeight={160} maxHeight={320} />
      <CodeEditor aria-label="Popup template" language="html" value={template} onChange={setTemplate} completions={fieldCompletions} minHeight={96} maxHeight={200} />
    </div>
  )
}

const POPUP_TEMPLATE = \`<h4>{callsign}</h4>
<p>Speed {speed} kn · heading {heading}°</p>\`

const FIELDS = [
  { label: 'callsign', detail: 'keyword' },
  { label: 'speed', detail: 'float' },
  { label: 'heading', detail: 'float' },
  { label: 'updated', detail: 'date' },
]

function fieldCompletions({ text, pos }: { text: string; pos: number }) {
  const m = /\\{(\\w*)$/.exec(text.slice(0, pos))
  if (!m) return null
  return { from: pos - m[1].length, options: FIELDS.map(f => ({ ...f, apply: \`\${f.label}}\` })) }
}
`,file:`docs/src/views.tsx`,lines:[253,266]},windowlayout:{code:`import { TbBellRinging, TbMap, TbMessages, TbStack2 } from 'react-icons/tb'
import { useToast } from '@kineticlogic/staresdk'
import { WindowLayout, type WindowKind, type WindowLayoutApi } from '@kineticlogic/staresdk/windows'

const paneBody = { padding: 'var(--space-md)', fontSize: 13, color: 'var(--color-text-primary)' }

const WINDOW_KINDS: WindowKind[] = [
  { id: 'map', title: 'Map', icon: <TbMap />, role: 'map', render: () => <div style={{ height: '100%', background: 'var(--color-bg-secondary)' }} /> },
  { id: 'layers', title: 'Map Layers', icon: <TbStack2 />, role: 'pane', render: () => <div style={paneBody}>Live AIS, ADS-B, Fences</div> },
  { id: 'log', title: 'Log', icon: <TbMessages />, role: 'pane', render: () => <div style={paneBody}>18:02 CVN-76 steady on 040.</div> },
  { id: 'alerts', title: 'Alerts', icon: <TbBellRinging />, role: 'pane', render: () => <div style={paneBody}>Loiter in Fence B: FV 2231.</div> },
]

function windowDefaults(api: WindowLayoutApi) {
  api.open('map')
  api.open('layers', { beside: 'map:1', side: 'left' })
  api.open('log', { beside: 'map:1', side: 'right' })
  api.open('alerts', { stackWith: 'log' })
}

export function WindowLayoutDemo() {
  const { toast } = useToast()
  return (
    <div style={{ height: 380 }}>
      <WindowLayout
        kinds={WINDOW_KINDS}
        mainWindowId="map:1"
        hideMainHeader
        saved={null}
        defaultLayout={windowDefaults}
        onLayoutChange={() => {}}
        maxMaps={1}
        popoutUrl="./popout/"
        labels={{ popOut: 'Pop out to a new window', returnToMain: 'Return to the main window', close: 'Close' }}
        onPopoutBlocked={() => toast({ variant: 'error', title: 'Pop-out blocked', message: 'The browser blocked the new window. Allow pop-ups for this site and try again.' })}
      />
    </div>
  )
}
`,file:`docs/src/views.tsx`,lines:[302,320]}};export{e as default};