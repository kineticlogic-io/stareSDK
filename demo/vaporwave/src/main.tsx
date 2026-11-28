// PLAZA OPS — the night-security console of the Evergreen Galleria, an imaginary two-level mall
// that opened in 1983, built only from stareSDK components. It is the test website for the looks (#52, #53): pick Standard, Vaporwave or Vice
// in the header and flip dark/light with the sun/moon button. `?look=` and `?theme=` force a
// combination without saving it; `#floor?state=loading|empty|error` forces a panel state.
import '../../../src/styles/global.css'
import 'uplot/dist/uPlot.min.css'
import '@xyflow/react/dist/style.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import './demo.css'
import { StrictMode, useEffect, useRef, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { TbDeviceTvOld, TbLayoutGrid, TbMoon, TbSun, TbSunset2 } from 'react-icons/tb'
import {
  Aesthetic, Button, ClockBadges, DockProvider, PageHeader, SegmentedControl, TabPanel, Tabs, ThemeProvider, ToastProvider,
  useTheme, useToast, type LookName,
} from '../../../src/index'
import { MALL } from './data'
import { FloorView } from './floor'
import { FeedsView } from './feeds'
import { TelemetryView } from './telemetry'
import { ConfigView } from './config'
import { useInitialLookAndTheme, useMediaQuery, useRoute, type TabId } from './shared'

setWorkerUrl(maplibreWorkerUrl)

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'floor', label: 'Floor' },
  { id: 'feeds', label: 'Feeds' },
  { id: 'telemetry', label: 'Telemetry' },
  { id: 'config', label: 'Config' },
]
const TAB_PREFIX = 'plaza'

/** The look picker: demo-only for now (#53), the place we try it before it moves anywhere else. */
function LookPicker({ compact }: { compact: boolean }) {
  const { look, commitLook } = useTheme()
  const option = (value: LookName, label: string, icon: ReactNode) =>
    compact ? { value, icon, ariaLabel: label } : { value, icon, label }
  return (
    <SegmentedControl<LookName>
      aria-label="Look"
      size="sm"
      value={look}
      onChange={commitLook}
      options={[
        option('standard', 'Standard', <TbLayoutGrid />),
        option('vaporwave', 'Vaporwave', <TbSunset2 />),
        option('vice', 'Vice', <TbDeviceTvOld />),
      ]}
    />
  )
}

/** The guide's sun/moon toggle, unchanged: dark and light work in every look. */
function ThemeToggle() {
  const { theme, commitTheme } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <Button variant="ghost" size="xs" icon={theme === 'dark' ? <TbSun /> : <TbMoon />} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`} onClick={() => commitTheme(next)} />
  )
}

function App() {
  useInitialLookAndTheme()
  const { look } = useTheme()
  const { toast } = useToast()
  const [route, go] = useRoute()
  const narrow = useMediaQuery('(max-width: 760px)')
  const retry = () => { location.hash = route.tab }

  // A failed load raises an error toast and the view keeps working (DESIGN-CONTRACT §7).
  const toasted = useRef('')
  useEffect(() => {
    const key = `${route.tab}:${route.state}`
    if (route.state !== 'error' || toasted.current === key) return
    toasted.current = key
    toast({ variant: 'error', title: 'Back office offline', message: `The ${route.tab} records could not be loaded.` })
  }, [route, toast])

  const view = { state: route.state, onRetry: retry }
  return (
    <div style={{
      position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column',
      background: 'var(--look-page-bg, var(--color-bg-primary))', fontFamily: 'var(--font-sans)', color: 'var(--color-text-primary)',
    }}>
      <PageHeader
        title="Plaza Ops"
        appName="stareSDK looks"
        center={narrow ? undefined : <ClockBadges clocks={[{ timezone: 'America/New_York', label: 'Mall' }, { timezone: 'UTC', label: 'UTC' }]} />}
        actions={<><LookPicker compact={narrow} /><ThemeToggle /></>}
      >
        {!narrow && (
          <span className="plaza-aesthetic">
            {look === 'vice' ? <Aesthetic tagline="エバーグリーン">{MALL.name}</Aesthetic> : `${MALL.name} · est. ${MALL.est}`}
          </span>
        )}
      </PageHeader>
      <Tabs variant="bar" aria-label="Workspaces" idPrefix={TAB_PREFIX} tabs={TABS} value={route.tab} onChange={(id) => go(id as TabId)} />
      <main style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: narrow ? 'var(--space-md)' : 'var(--space-lg)', marginRight: 'var(--assistant-width, 0px)' }}>
        <TabPanel id={route.tab} idPrefix={TAB_PREFIX} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          {route.tab === 'floor' && <FloorView {...view} />}
          {route.tab === 'feeds' && <FeedsView {...view} />}
          {route.tab === 'telemetry' && <TelemetryView {...view} />}
          {route.tab === 'config' && <ConfigView {...view} />}
        </TabPanel>
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <DockProvider>
          <App />
        </DockProvider>
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
)
