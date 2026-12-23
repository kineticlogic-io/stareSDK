// FEEDS: every signal the security desk fuses (GraphView), and the editor for building a new feed
// (FlowCanvas), its edges animated for data in flight.
import { useCallback, useState } from 'react'
import { TbRoute, TbSpeakerphone, TbVideo } from 'react-icons/tb'
import { addEdge, applyEdgeChanges, applyNodeChanges, Handle, Position, type Connection, type EdgeChange, type NodeChange, type NodeProps } from '@xyflow/react'
import { Badge, CollapsiblePanel } from '../../../src/index'
import { GraphView } from '../../../src/graph-view'
import { FlowCanvas, type FlowCanvasEdge, type FlowCanvasNode, type FlowPaletteItem } from '../../../src/flow-canvas'
import { FEED_LINKS, FEED_NODES } from './data'
import { PAD, PanelBody, type PanelState } from './shared'

export function FeedsView({ state, onRetry }: { state: PanelState; onRetry: () => void }) {
  const [selected, setSelected] = useState<string[]>(['desk'])
  const node = FEED_NODES.find((n) => n.id === selected[0])
  return (
    <>
      <CollapsiblePanel title="Signal flow" persistKey="plaza:signal-flow" badge={state === 'ready' ? `${FEED_NODES.length} nodes` : undefined}>
        <PanelBody state={state} noun="feeds" emptyHint="Connect a camera bank, door contact or radio to start a feed." onRetry={onRetry}>
          <div style={{ ...PAD, display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            <GraphView aria-label="Signal flow into the security desk" nodes={FEED_NODES} links={FEED_LINKS} layout="hierarchy" direction="LR" selectedIds={selected} onSelect={setSelected} style={{ height: 400 }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', fontSize: 12, color: 'var(--color-text-secondary)' }}>
              {node ? <><Badge size="sm" color={node.tone === 'danger' ? 'danger' : node.tone === 'warning' ? 'warning' : node.tone === 'muted' ? 'grey' : 'brand'}>{node.label}</Badge>{node.sublabel}</> : 'Select a node.'}
            </div>
          </div>
        </PanelBody>
      </CollapsiblePanel>
      <CollapsiblePanel title="Feed editor" persistKey="plaza:feed-editor">
        <PanelBody state={state} noun="feed steps" emptyHint="Drag a source from the palette to begin." onRetry={onRetry}>
          <div style={PAD}><FeedEditor /></div>
        </PanelBody>
      </CollapsiblePanel>
    </>
  )
}

type StepKind = 'source' | 'transform' | 'output'
const RANK: Record<StepKind, number> = { source: 0, transform: 1, output: 2 }

function StepNode({ data, selected }: NodeProps) {
  const d = data as { label: string; kind: StepKind }
  return (
    <div style={{
      minWidth: 136, padding: '6px 10px', borderRadius: 'var(--radius-md)', fontSize: 12, fontFamily: 'var(--font-sans)',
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
const NODE_TYPES = { step: StepNode }

const PALETTE: FlowPaletteItem[] = [
  { type: 'source', label: 'CCTV camera', description: 'One camera on a bank', icon: <TbVideo />, group: 'Source' },
  { type: 'transform', label: 'Checkpoint matcher', description: 'Flag a missed swipe', icon: <TbRoute />, group: 'Transform' },
  { type: 'output', label: 'PA announcement', description: 'Speak on the PA', icon: <TbSpeakerphone />, group: 'Output' },
]

const START_NODES: FlowCanvasNode[] = [
  { id: 'n1', type: 'step', position: { x: 0, y: 40 }, data: { kind: 'source', label: 'Checkpoint swipes' } },
  { id: 'n2', type: 'step', position: { x: 220, y: 40 }, data: { kind: 'transform', label: 'Checkpoint matcher' } },
  { id: 'n3', type: 'step', position: { x: 440, y: 40 }, data: { kind: 'output', label: 'Security desk' } },
]
const START_EDGES: FlowCanvasEdge[] = [
  { id: 'n1-n2', source: 'n1', target: 'n2', animated: true },
  { id: 'n2-n3', source: 'n2', target: 'n3', animated: true },
]

function FeedEditor() {
  const [nodes, setNodes] = useState<FlowCanvasNode[]>(START_NODES)
  const [edges, setEdges] = useState<FlowCanvasEdge[]>(START_EDGES)
  const kindOf = useCallback((id: string) => (nodes.find((n) => n.id === id)?.data as { kind: StepKind } | undefined)?.kind, [nodes])
  return (
    <FlowCanvas
      aria-label="Feed editor"
      height={300}
      nodes={nodes}
      edges={edges}
      nodeTypes={NODE_TYPES}
      palette={PALETTE}
      minimap
      onNodesChange={(ch: NodeChange[]) => setNodes((ns) => applyNodeChanges(ch, ns))}
      onEdgesChange={(ch: EdgeChange[]) => setEdges((es) => applyEdgeChanges(ch, es))}
      onConnect={(c: Connection) => setEdges((es) => addEdge(c, es))}
      isValidConnection={(c) => {
        const a = kindOf(c.source)
        const b = kindOf(c.target)
        return !!a && !!b && (RANK[b] === RANK[a] + 1 || (a === 'transform' && b === 'transform'))
      }}
      onDropNode={(type, position) => setNodes((ns) => [...ns, { id: `n${Date.now()}`, type: 'step', position, data: { kind: type as StepKind, label: `New ${type}` } }])}
    />
  )
}
