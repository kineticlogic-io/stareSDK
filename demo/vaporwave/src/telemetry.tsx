// TELEMETRY: the night replayed (PlaybackTimeline), activity after close (TimeSeriesChart), the
// concourse ceiling under the skylight (ProfileChart) and patrol round times (BreaksHistogram).
import { useEffect, useMemo, useRef, useState } from 'react'
import { advanceSelection, BreaksHistogram, CollapsiblePanel, Label, PlaybackTimeline, ProfileChart, RampPicker, rampById, sampleRamp } from '../../../src/index'
import { TimeSeriesChart } from '../../../src/chart'
import { ACTIVITY, CEILING, DOOR_EVENTS, LANE_END, LANE_START, MINUTES, RADIO_KEYS, ROUND_BINS, SWIPES } from './data'
import { PAD, PanelBody, type PanelState } from './shared'

export function TelemetryView({ state, onRetry }: { state: PanelState; onRetry: () => void }) {
  return (
    <>
      <CollapsiblePanel title="Night replay" persistKey="plaza:replay">
        <PanelBody state={state} noun="the replay" emptyTitle="Nothing to replay yet" emptyHint="Nothing was recorded tonight yet." onRetry={onRetry}>
          <div style={PAD}><Replay /></div>
        </PanelBody>
      </CollapsiblePanel>
      <CollapsiblePanel title="Activity after close" persistKey="plaza:activity">
        <PanelBody state={state} noun="activity" emptyTitle="No activity yet" emptyHint="Motion, radio and door events report here after close." onRetry={onRetry}>
          <div style={PAD}>
            <TimeSeriesChart
              aria-label="Motion, radio and door events per minute after close"
              times={MINUTES}
              unit="/min"
              series={[
                { label: 'CCTV motion', values: ACTIVITY.motion, tone: 'accent' },
                { label: 'Radio keys', values: ACTIVITY.radio, tone: 'info' },
                { label: 'Door events', values: ACTIVITY.doors, tone: 'warning' },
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
        <CollapsiblePanel title="Patrol rounds" persistKey="plaza:rounds">
          <PanelBody state={state} noun="patrol rounds" emptyHint="Round times appear after the first full round." onRetry={onRetry}>
            <div style={PAD}><Rounds /></div>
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
        { id: 'doors', label: 'Door events', density: { ...bucket, counts: DOOR_EVENTS } },
        { id: 'radio', label: 'Radio traffic', tone: 'info', density: { ...bucket, counts: RADIO_KEYS } },
        { id: 'swipes', label: 'Checkpoint swipes', tone: 'warning', instants: SWIPES },
        { id: 'tapes', label: 'CCTV tapes', tone: 'neutral', loading: true },
      ]}
    />
  )
}

function Rounds() {
  const [breaks, setBreaks] = useState([15, 35, 45, 60, 95])
  const [rampId, setRampId] = useState('seq-plasma')
  const [reversed, setReversed] = useState(false)
  const colors = useMemo(() => {
    const ramp = rampById(rampId) ?? rampById('seq-plasma')!
    return sampleRamp(ramp, breaks.length - 1, reversed)
  }, [rampId, reversed, breaks.length])
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
      <BreaksHistogram
        aria-label="Patrol rounds by how long they took, with the class breaks"
        bins={ROUND_BINS}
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
