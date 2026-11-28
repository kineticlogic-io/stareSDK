// TELEMETRY: the night replayed (PlaybackTimeline), footfall per zone (TimeSeriesChart), the
// concourse ceiling under the skylight (ProfileChart) and dwell-time classes (BreaksHistogram).
import { useEffect, useMemo, useRef, useState } from 'react'
import { advanceSelection, BreaksHistogram, CollapsiblePanel, Label, PlaybackTimeline, ProfileChart, RampPicker, rampById, sampleRamp } from '../../../src/index'
import { TimeSeriesChart } from '../../../src/chart'
import { ALARMS, CEILING, COINS, DOORS, DWELL_BINS, FOOTFALL, LANE_END, LANE_START, MINUTES } from './data'
import { PAD, PanelBody, type PanelState } from './shared'

export function TelemetryView({ state, onRetry }: { state: PanelState; onRetry: () => void }) {
  return (
    <>
      <CollapsiblePanel title="Night replay" persistKey="plaza:replay">
        <PanelBody state={state} noun="the replay" emptyTitle="Nothing to replay yet" emptyHint="Nothing was recorded tonight yet." onRetry={onRetry}>
          <div style={PAD}><Replay /></div>
        </PanelBody>
      </CollapsiblePanel>
      <CollapsiblePanel title="Footfall" persistKey="plaza:footfall">
        <PanelBody state={state} noun="footfall" emptyHint="Door counters report here once the first visitor walks in." onRetry={onRetry}>
          <div style={PAD}>
            <TimeSeriesChart
              aria-label="Footfall per zone after closing"
              times={MINUTES}
              unit="/min"
              series={[
                { label: 'Atrium', values: FOOTFALL.atrium, tone: 'accent' },
                { label: 'Food court', values: FOOTFALL.food, tone: 'info' },
                { label: 'Arcade', values: FOOTFALL.arcade, tone: 'warning' },
              ]}
            />
          </div>
        </PanelBody>
      </CollapsiblePanel>
      <div className="plaza-row">
        <CollapsiblePanel title="Concourse ceiling" persistKey="plaza:ceiling">
          <PanelBody state={state} noun="the survey" emptyTitle="No ceiling survey yet" emptyHint="Run a ceiling survey to draw the profile." onRetry={onRetry}>
            <div style={PAD}>
              <ProfileChart
                aria-label="Ceiling height along the concourse, from the west anchor to the east anchor"
                samples={CEILING}
                sightLine={[{ distance_m: 60, height_m: 6 }, { distance_m: 540, height_m: 6.5 }]}
                obstruction={{ distance_m: 300, height_m: 6.2 }}
                height={170}
              />
            </div>
          </PanelBody>
        </CollapsiblePanel>
        <CollapsiblePanel title="Dwell time" persistKey="plaza:dwell">
          <PanelBody state={state} noun="visits" emptyHint="Dwell times appear after the first visit ends." onRetry={onRetry}>
            <div style={PAD}><Dwell /></div>
          </PanelBody>
        </CollapsiblePanel>
      </div>
    </>
  )
}

function Replay() {
  const extent = { start: LANE_START, end: LANE_END }
  const [range, setRange] = useState({ start: LANE_START + 3_600_000, end: LANE_START + 2.5 * 3_600_000 })
  const [playing, setPlaying] = useState(false)
  const [step, setStep] = useState(10 * 60_000)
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
  const bucket = { start: LANE_START, end: LANE_END }
  return (
    <PlaybackTimeline
      aria-label="Replay of the night"
      extent={extent}
      selection={range}
      onSelectionChange={setRange}
      playing={playing}
      onPlayingChange={setPlaying}
      onStep={(dir) => setRange((r) => advanceSelection(r, step, dir, extent).selection)}
      step={step}
      onStepChange={setStep}
      live={range.end >= LANE_END}
      lanes={[
        { id: 'doors', label: 'Door counters', density: { ...bucket, counts: DOORS } },
        { id: 'coins', label: 'Arcade coin drops', tone: 'info', density: { ...bucket, counts: COINS } },
        { id: 'alarms', label: 'Alarms', tone: 'warning', instants: ALARMS },
        { id: 'cctv', label: 'CCTV archive', tone: 'neutral', loading: true },
      ]}
    />
  )
}

function Dwell() {
  const [breaks, setBreaks] = useState([0, 10, 30, 60, 120])
  const [rampId, setRampId] = useState('seq-plasma')
  const [reversed, setReversed] = useState(false)
  const colors = useMemo(() => {
    const ramp = rampById(rampId) ?? rampById('seq-plasma')!
    return sampleRamp(ramp, breaks.length - 1, reversed)
  }, [rampId, reversed, breaks.length])
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
      <BreaksHistogram
        aria-label="Visits by dwell time, with the class breaks"
        bins={DWELL_BINS}
        breaks={breaks}
        colors={colors}
        height={96}
        formatValue={(v) => `${Math.round(v)} min`}
        onBreakChange={(i, v) => setBreaks((b) => b.map((x, j) => (j === i ? Math.round(v) : x)))}
      />
      <div className="plaza-field" style={{ maxWidth: 280 }}>
        <Label>Class colours</Label>
        <RampPicker kind="sequential-diverging" rampId={rampId} onChange={setRampId} reversed={reversed} onReverseChange={setReversed} />
      </div>
    </div>
  )
}
