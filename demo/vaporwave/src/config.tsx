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
  const [mall, setMall] = useState('Evergreen Galleria')
  const [close, setClose] = useState<string | null>('21:00')
  const [music, setMusic] = useState<string | null>('chimes')
  const [fountain, setFountain] = useState(false)
  const [neon, setNeon] = useState(true)
  const [brightness, setBrightness] = useState(80)
  const [patrol, setPatrol] = useState<[number, number]>([30, 60])
  const clearArchive = async () => {
    if (await confirm('Rewind and erase tonight\'s CCTV tapes? This cannot be undone.', { title: 'Erase tapes', confirmLabel: 'Erase tapes' })) {
      toast({ variant: 'warning', message: 'Tonight\'s CCTV tapes erased.' })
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
      <RadioGroup ariaLabel="After-hours PA" label="After-hours PA" value={music} onChange={setMusic} orientation="horizontal" size="sm"
        options={[{ value: 'chimes', label: 'Hourly chimes' }, { value: 'easy', label: 'Easy listening' }, { value: 'silence', label: 'Silence', description: 'patrol radio only' }]} />
      <Checkbox label="Keep the fountain running after close" checked={fountain} onChange={setFountain} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', fontSize: 12, color: 'var(--color-text-primary)' }}>
        <Toggle size="sm" value={neon} onChange={setNeon} aria-label="Exterior sign lit" /> Exterior sign lit
      </div>
      <div className="plaza-field">
        <Label>Sign brightness</Label>
        <Slider min={0} max={100} step={5} value={brightness} onChange={setBrightness} disabled={!neon} aria-label="Sign brightness" formatValue={(v) => `${v}%`} />
      </div>
      <div className="plaza-field">
        <Label>Patrol round interval</Label>
        <RangeSlider minValue={patrol[0]} maxValue={patrol[1]} min={15} max={120} ariaLabels={['Shortest round interval', 'Longest round interval']} formatValue={(v) => `${v} min`} onChange={(lo, hi) => setPatrol([lo, hi])} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
        <Button size="sm" icon={<TbDeviceFloppy />} onClick={() => toast({ variant: 'success', message: `Night mode saved for ${mall}.` })}>Save</Button>
        <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'info', message: 'Form reset to the saved settings.' })}>Reset</Button>
        <Button size="sm" variant="danger" icon={<TbTrash />} onClick={clearArchive}>Erase tapes</Button>
      </div>
    </div>
  )
}

const BADGES: Array<[BadgeColor, string]> = [
  ['grey', 'Off duty'], ['brand', 'Desk'], ['blue', 'Open late'], ['success', 'Secured'], ['warning', 'Unsecured'], ['danger', 'Alarm'],
]

function Alerts() {
  const { toast } = useToast()
  return (
    <div style={{ ...PAD, display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Send a test alert in each tone.</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
        <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'success', message: 'Door 14 secured by Officer Brandt.' })}>Success</Button>
        <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'info', message: 'Officer Reyes swiped CP-3, fountain court.' })}>Info</Button>
        <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'warning', message: 'CP-7 missed on this round: arcade bridge.' })}>Warning</Button>
        <Button size="sm" variant="secondary" onClick={() => toast({ variant: 'error', title: 'Police callbox', message: 'The callbox line is down.' })}>Error</Button>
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
    const line = value.split('\n').findIndex((l) => /"sign_brightness":\s*(1\.[0-9]*[1-9]|[2-9])/.test(l))
    return line >= 0 ? [{ line: line + 1, message: 'Sign brightness above 1.0 burns out the tubes', severity: 'warning' }] : []
  }, [value])
  return <CodeEditor aria-label="Night mode config" language="json" value={value} onChange={setValue} diagnostics={diagnostics} minHeight={180} maxHeight={320} />
}
