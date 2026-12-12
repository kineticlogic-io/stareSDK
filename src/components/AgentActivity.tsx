import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { TbAlertTriangle, TbCheck, TbChevronRight, TbLoader2 } from 'react-icons/tb'

/**
 * The agents an assistant turn runs, live: one row per agent with its state and what it is
 * doing now, expandable to its steps and its streamed thinking. While the answer streams the
 * card folds into its `summary` line, which reopens it.
 */

export type AgentActivityState = 'working' | 'done' | 'failed'

/** One thing an agent did: a tool call, a tool result, or a remark it made between steps. */
export interface AgentActivityStep {
  kind: 'call' | 'result' | 'note'
  /** The step's one-line label (a tool's plain-words name, or a remark's first line). */
  label: string
  /** Shown when the step is expanded: a call's arguments, a result, a remark in full. */
  detail?: string
}

export interface AgentActivityAgent {
  id: string
  name: string
  state: AgentActivityState
  /** What the agent is doing now, shown beside its name while it works. */
  current?: string
  steps: AgentActivityStep[]
  /** The model's streamed reasoning, when the model server sends it. */
  thinking?: string
}

export interface AgentActivityProps {
  agents: AgentActivityAgent[]
  /** The folded card's line, such as "Asked 2 agents, 7 tool calls". */
  summary: string
  /** The answer is streaming or done: the card starts folded. */
  folded: boolean
  /** The analyst stopped the turn. */
  interrupted?: boolean
}

const THINKING_TAIL_LINES = 3

const STATE_LABEL: Record<AgentActivityState, string> = { working: 'Working', done: 'Done', failed: 'Failed' }

const STATE_COLOR: Record<AgentActivityState, string> = {
  working: 'var(--color-accent)',
  done: 'var(--status-success)',
  failed: 'var(--color-destructive)',
}

const cardStyle: CSSProperties = {
  margin: '4px var(--space-sm)',
  padding: '6px 10px',
  background: 'var(--surface-layer-2)',
  border: '1px solid var(--color-glass-border)',
  borderRadius: 'var(--radius-md)',
  fontFamily: 'var(--font-sans)',
  fontSize: 11,
  color: 'var(--color-text-primary)',
}

const detailStyle: CSSProperties = {
  margin: '4px 0 0',
  padding: '6px 8px',
  background: 'var(--color-bg-secondary)',
  border: '1px solid var(--color-glass-border)',
  borderRadius: 'var(--radius-sm)',
  fontSize: 10,
  fontFamily: 'var(--font-mono)',
  maxHeight: 220,
  overflow: 'auto',
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
}

const mutedStyle: CSSProperties = { color: 'var(--color-text-secondary)' }

/** A chevron that turns with `open` (transform only). */
function Chevron({ open }: { open: boolean }) {
  return (
    <span aria-hidden style={{ display: 'inline-flex', transform: open ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 120ms ease' }}>
      <TbChevronRight size={11} />
    </span>
  )
}

/** A full-width header button that toggles `open`. */
function Toggle({ open, onToggle, children, label }: { open: boolean; onToggle: () => void; children: ReactNode; label?: string }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={label}
      className="ui-disclosure__toggle"
      onClick={onToggle}
      style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%', cursor: 'pointer', minWidth: 0 }}
    >
      <Chevron open={open} />
      {children}
    </button>
  )
}

function StateIcon({ state }: { state: AgentActivityState }) {
  const style: CSSProperties = { display: 'inline-flex', color: STATE_COLOR[state], flexShrink: 0 }
  if (state === 'working') {
    return <span aria-hidden className="ui-agent-activity__spinner" style={style}><TbLoader2 size={12} /></span>
  }
  return <span aria-hidden style={style}>{state === 'done' ? <TbCheck size={12} /> : <TbAlertTriangle size={12} />}</span>
}

function StepRow({ step }: { step: AgentActivityStep }) {
  const [open, setOpen] = useState(false)
  const tag = step.kind === 'call' ? 'CALL' : step.kind === 'result' ? 'RESULT' : null
  const line = (
    <>
      {tag && <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.08em', minWidth: 42, ...mutedStyle }}>{tag}</span>}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontStyle: tag ? 'normal' : 'italic', minWidth: 0 }}>
        {step.label}
      </span>
    </>
  )
  if (!step.detail) {
    return <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingLeft: 17 }}>{line}</div>
  }
  return (
    <div>
      <Toggle open={open} onToggle={() => setOpen(o => !o)}>{line}</Toggle>
      {open && <pre style={detailStyle}>{step.detail}</pre>}
    </div>
  )
}

/** The agent's reasoning: its last lines while closed, all of it when opened. */
function Thinking({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const tail = text.trimEnd().split('\n').slice(-THINKING_TAIL_LINES).join('\n')
  return (
    <div>
      <Toggle open={open} onToggle={() => setOpen(o => !o)}><span style={mutedStyle}>Thinking</span></Toggle>
      <div style={{ ...(open ? detailStyle : { paddingLeft: 17, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }), ...mutedStyle, fontStyle: 'italic' }}>
        {open ? text : tail}
      </div>
    </div>
  )
}

function AgentRow({ agent }: { agent: AgentActivityAgent }) {
  const [open, setOpen] = useState(false)
  const hasDetail = agent.steps.length > 0 || Boolean(agent.thinking)
  const header = (
    <>
      <StateIcon state={agent.state} />
      <span style={{ fontWeight: 600, flexShrink: 0 }}>{agent.name}</span>
      {agent.state === 'working' && agent.current && (
        <span style={{ ...mutedStyle, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{agent.current}</span>
      )}
      <span style={{ marginLeft: 'auto', flexShrink: 0, color: agent.state === 'working' ? 'var(--color-text-secondary)' : STATE_COLOR[agent.state] }}>{STATE_LABEL[agent.state]}</span>
    </>
  )
  return (
    <li style={{ listStyle: 'none', padding: '3px 0' }}>
      {hasDetail ? (
        <Toggle open={open} onToggle={() => setOpen(o => !o)}>{header}</Toggle>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingLeft: 17 }}>{header}</div>
      )}
      {open && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, margin: '4px 0 2px 17px' }}>
          {agent.steps.map((step, i) => <StepRow key={i} step={step} />)}
          {agent.thinking && <Thinking text={agent.thinking} />}
        </div>
      )}
    </li>
  )
}

export function AgentActivity({ agents, summary, folded, interrupted = false }: AgentActivityProps) {
  const [openedByUser, setOpenedByUser] = useState<boolean | null>(null)
  if (agents.length === 0) return null
  const open = openedByUser ?? !folded
  return (
    <div style={cardStyle}>
      <Toggle open={open} onToggle={() => setOpenedByUser(!open)}>
        <span style={mutedStyle}>{summary}</span>
      </Toggle>
      {open && (
        <ul style={{ margin: '4px 0 0', padding: 0 }}>
          {agents.map(agent => <AgentRow key={agent.id} agent={agent} />)}
        </ul>
      )}
      {interrupted && <div style={{ ...mutedStyle, fontStyle: 'italic', paddingLeft: 17, marginTop: 4 }}>Interrupted by user…</div>}
    </div>
  )
}
