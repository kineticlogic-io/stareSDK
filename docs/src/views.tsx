// The optional-entry-point examples: TimeSeriesChart (uplot), GraphView (deck.gl),
// FlowCanvas (React Flow), MapView (MapLibre), CodeEditor (CodeMirror) and WindowLayout (dockview). Loaded on demand from demos.tsx, the way an app
// imports them from their own subpaths.
import 'uplot/dist/uPlot.min.css'
import '@xyflow/react/dist/style.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import 'dockview-react/dist/styles/dockview.css'
import { useCallback, useMemo, useRef, useState } from 'react'
import { setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { TbArrowsShuffle, TbBellRinging, TbDownload, TbFocusCentered, TbMap, TbMessages, TbMinus, TbPlugConnected, TbPlus, TbSelect, TbStack2 } from 'react-icons/tb'
import { addEdge, applyEdgeChanges, applyNodeChanges, Handle, Position, type Connection, type EdgeChange, type NodeChange, type NodeProps } from '@xyflow/react'
import { Badge, Button, SegmentedControl, ToolbarButton, useToast } from '../../src/index'
import { TimeSeriesChart } from '../../src/chart'
import { GraphView, type GraphViewHandle, type GraphViewLayout, type GraphViewLegendItem, type GraphViewLink, type GraphViewNode } from '../../src/graph-view'
import { FlowCanvas, type FlowCanvasEdge, type FlowCanvasNode, type FlowPaletteItem } from '../../src/flow-canvas'
import { MapView, type MapArea, type MapLine, type MapPoint } from '../../src/map-view'
import { NotebookOutput, type NotebookOutputData } from '../../src/notebook-output'
import { CodeEditor, type CodeEditorDiagnostic } from '../../src/code-editor'
import { WindowLayout, type WindowKind, type WindowLayoutApi } from '../../src/windows'

setWorkerUrl(maplibreWorkerUrl)

// ---------------------------------------------------------------- TimeSeriesChart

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

// ---------------------------------------------------------------- GraphView

const VESSELS = ['Arctic Dawn', 'Baltic Star', 'Coral Reef', 'Delta Queen', 'Ebb Tide', 'Fair Wind', 'Gulf Runner', 'Harbor Light']
const MEETINGS = 6
const VESSEL_COLOR = '#4FA3D9'
const MEETING_COLOR = '#E0A33A'

const NETWORK_NODES: GraphViewNode[] = [
  ...VESSELS.map((label, i) => ({ id: `v${i}`, label, color: VESSEL_COLOR })),
  ...Array.from({ length: MEETINGS }, (_, i) => ({ id: `m${i}`, label: `Meeting ${i + 1}`, sublabel: 'stop', color: MEETING_COLOR, size: 16, dimmed: i > 3 })),
]

const NETWORK_LINKS: GraphViewLink[] = Array.from({ length: MEETINGS }, (_, i) => [
  { id: `m${i}a`, source: `v${i % VESSELS.length}`, target: `m${i}`, dimmed: i > 3, directed: true, label: i === 0 ? 'first seen' : undefined },
  { id: `m${i}b`, source: `v${(i * 3 + 1) % VESSELS.length}`, target: `m${i}`, dimmed: i > 3, ended: i === 2 },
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

// ---------------------------------------------------------------- FlowCanvas

type StepKind = 'source' | 'transform' | 'output'
const STEP_RANK: Record<StepKind, number> = { source: 0, transform: 1, output: 2 }

function StepNode({ data, selected }: NodeProps) {
  const d = data as { label: string; kind: StepKind }
  return (
    <div style={{
      minWidth: 128, padding: '6px 10px', borderRadius: 'var(--radius-md)', fontSize: 12,
      background: 'var(--color-bg-secondary)', color: 'var(--color-text-primary)',
      border: `1px solid ${selected ? 'var(--color-accent)' : 'var(--border-strong)'}`,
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
          id: `n${Date.now()}`, type: 'step', position, data: { kind: type as StepKind, label: `New ${type}` },
        }])}
      />
      <span className="caption">
        Drag a step from the palette (or focus it and press Enter), connect source → transform → output, select and press
        Delete to remove. <Button size="sm" variant="ghost" onClick={() => setReadOnly(r => !r)}>{readOnly ? 'Edit' : 'Read only'}</Button>
      </span>
    </div>
  )
}

// ---------------------------------------------------------------- MapView

const COUNTRIES = 'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_110m_admin_0_countries.geojson'

// Data colours are theme-invariant by design (they are not chrome), so they are literal here.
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

// ---------------------------------------------------------------- NotebookOutput

const PORTS = [['Rotterdam', 412, 4.05, 51.95], ['Antwerp', 375, 4.35, 51.27], ['Hamburg', 338, 9.97, 53.54], ['Valencia', 301, -0.32, 39.44], ['Piraeus', 264, 23.62, 37.94]] as const
const OUTPUTS: NotebookOutputData[] = [
  { output_type: 'stream', name: 'stdout', text: 'Fetched 1,204 records\n' },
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

// ---------------------------------------------------------------- CodeEditor

const CONFIG = `{
  "name": "ais-coastal",
  "kind": "udp",
  "port": 80,
  "format": "nmea",
  "gate_m": 2500
}`

export function CodeEditorDemo() {
  const [value, setValue] = useState(CONFIG)
  const diagnostics = useMemo<CodeEditorDiagnostic[]>(() => {
    const line = value.split('\n').findIndex(l => /"port":\s*80\b/.test(l))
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

const POPUP_TEMPLATE = `<h4>{callsign}</h4>
<p>Speed {speed} kn · heading {heading}°</p>`

const FIELDS = [
  { label: 'callsign', detail: 'keyword' },
  { label: 'speed', detail: 'float' },
  { label: 'heading', detail: 'float' },
  { label: 'updated', detail: 'date' },
]

/** Offers the layer's fields after a `{`, the way a popup-template editor would. */
function fieldCompletions({ text, pos }: { text: string; pos: number }) {
  const m = /\{(\w*)$/.exec(text.slice(0, pos))
  if (!m) return null
  return { from: pos - m[1].length, options: FIELDS.map(f => ({ ...f, apply: `${f.label}}` })) }
}

// ---------------------------------------------------------------- WindowLayout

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
