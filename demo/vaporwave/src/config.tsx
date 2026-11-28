// CONFIG: the night-mode form, the alerts and badges every status tone uses, the raw config in a
// CodeEditor, and the release notes in MDText (with a Mermaid diagram).
import { useMemo, useState } from 'react'
import { TbDeviceFloppy, TbTrash } from 'react-icons/tb'
import {
  Badge, Button, Checkbox, CollapsiblePanel, Input, Label, MDText, RadioGroup, RangeSlider, Select, Slider, Toggle, useToast,
  type BadgeColor,
} from '../../../src/index'
import { CodeEditor, type CodeEditorDiagnostic } from '../../../src/code-editor'
import { CONFIG_JSON, RELEASE_NOTES } from './data'
import { PAD, PanelBody, type PanelState } from './shared'

export function ConfigView({ state, onRetry }: { state: PanelState; onRetry: () => void }) {
  return (
    <>
      <div className="plaza-row">
        <CollapsiblePanel title="Night mode" persistKey="plaza:night-mode">
          <PanelBody state={state} noun="settings" emptyHint="Set closing time to turn on night mode." onRetry={onRetry}>
            <NightModeForm />
          </PanelBody>
        </CollapsiblePanel>
        <CollapsiblePanel title="Alerts" persistKey="plaza:alerts">
          <PanelBody state={state} noun="alerts" emptyHint="Alerts appear once a feed reports." onRetry={onRetry}>
            <Alerts />
          </PanelBody>
        </CollapsiblePanel>
      </div>
      <CollapsiblePanel title="Config" persistKey="plaza:config">
        <PanelBody state={state} noun="the config" emptyTitle="No config yet" emptyHint="Save the night-mode form to create one." onRetry={onRetry}>
          <div style={PAD}><ConfigEditor /></div>
        </PanelBody>
      </CollapsiblePanel>
      <CollapsiblePanel title="Release notes" persistKey="plaza:notes">
        <PanelBody state={state} noun="release notes" emptyHint="Notes appear with the next release." onRetry={onRetry}>
          <div style={{ ...PAD, maxWidth: 760 }}><MDText markdown={RELEASE_NOTES} /></div>
        </PanelBody>
      </CollapsiblePanel>
    </>
  )
}

function NightModeForm() {
  const { toast, confirm } = useToast()
  const [mall, setMall] = useState('Plaza Vista')
  const [close, setClose] = useState<string | null>('22:00')
  const [music, setMusic] = useState<string | null>('mallsoft')
  const [fountain, setFountain] = useState(true)
  const [neon, setNeon] = useState(true)
  const [brightness, setBrightness] = useState(80)
  const [patrol, setPatrol] = useState<[number, number]>([30, 60])
  const clearArchive = async () => {
    if (await confirm('Clear tonight\'s CCTV archive? This cannot be undone.', { title: 'Clear archive', confirmLabel: 'Clear archive' })) {
      toast({ variant: 'warning', message: 'Tonight\'s CCTV archive cleared.' })
    }
  }
  return (
    <div style={{ ...PAD, display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
      <div className="plaza-field"><Label htmlFor="cfg-mall">Mall name</Label><Input id="cfg-mall" value={mall} onChange={(e) => setMall(e.target.value)} /></div>
      <div className="plaza-field">
        <Label htmlFor="cfg-close">Closing time</Label>
        <Select id="cfg-close" ariaLabel="Closing time" value={close} onChange={setClose}
          options={[{ value: '21:00', label: '21:00' }, { value: '22:00', label: '22:00' }, { value: '23:00', label: '23:00' }, { value: '00:00', label: 'Midnight' }]} />
      </div>
      <RadioGroup ariaLabel="After-hours music" label="After-hours music" value={music} onChange={setMusic} orientation="horizontal" size="sm"
        options={[{ value: 'mallsoft', label: 'Mallsoft' }, { value: 'jazz', label: 'Smooth jazz' }, { value: 'silence', label: 'Silence', description: 'saves power' }]} />
      <Checkbox label="Keep the fountain running after close" checked={fountain} onChange={setFountain} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', fontSize: 12, color: 'var(--color-text-primary)' }}>
        <Toggle size="sm" value={neon} onChange={setNeon} aria-label="Neon signs on" /> Neon signs on
      </div>
      <div className="plaza-field">
        <Label>Neon brightness</Label>
        <Slider min={0} max={100} step={5} value={brightness} onChange={setBrightness} disabled={!neon} aria-label="Neon brightness" formatValue={(v) => `${v}%`} />
      </div>
      <div className="plaza-field">
        <Label>Patrol interval</Label>
        <RangeSlider minValue={patrol[0]} maxValue={patrol[1]} min={15} max={120} ariaLabels={['Shortest patrol interval', 'Longest patrol interval']} formatValue={(v) => `${v} min`} onChange={(lo, hi) => setPatrol([lo, hi])} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
        <Button size="sm" icon={<TbDeviceFloppy />} onClick={() => toast({ variant: 'success', message: `Night mode saved for ${mall}.` })}>Save</Button>
        <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'info', message: 'Form reset to the saved settings.' })}>Reset</Button>
        <Button size="sm" variant="danger" icon={<TbTrash />} onClick={clearArchive}>Clear archive</Button>
      </div>
    </div>
  )
}

const BADGES: Array<[BadgeColor, string]> = [
  ['grey', 'Closed'], ['brand', 'Featured'], ['blue', 'Info'], ['success', 'Open'], ['warning', 'Restocking'], ['danger', 'Fault'],
]

function Alerts() {
  const { toast } = useToast()
  return (
    <div style={{ ...PAD, display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Send a test alert in each tone.</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
        <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'success', message: 'Fountain pump restarted.' })}>Success</Button>
        <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'info', message: 'Patrol passed the atrium.' })}>Info</Button>
        <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'warning', message: 'Arcade coin box 80% full.' })}>Warning</Button>
        <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'error', title: 'Security pager', message: 'The pager gateway did not answer.' })}>Error</Button>
      </div>
      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Badge tones, filled and outlined.</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
        {BADGES.map(([c, l]) => <Badge key={c} size="sm" color={c}>{l}</Badge>)}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
        {BADGES.map(([c, l]) => <Badge key={c} size="sm" color={c} outline>{l}</Badge>)}
      </div>
    </div>
  )
}

function ConfigEditor() {
  const [value, setValue] = useState(CONFIG_JSON)
  const diagnostics = useMemo<CodeEditorDiagnostic[]>(() => {
    const line = value.split('\n').findIndex((l) => /"neon_brightness":\s*(1\.[0-9]*[1-9]|[2-9])/.test(l))
    return line >= 0 ? [{ line: line + 1, message: 'Neon brightness above 1.0 voids the sign warranty', severity: 'warning' }] : []
  }, [value])
  return <CodeEditor aria-label="Night mode config" language="json" value={value} onChange={setValue} diagnostics={diagnostics} minHeight={180} maxHeight={320} />
}
