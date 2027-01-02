import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { TbX } from 'react-icons/tb'
import { Flyout } from './Flyout.js'
import { ToolbarButton } from './ToolbarButton.js'

export interface SelectionBarAction {
  id: string
  label: string
  icon: ReactNode
  run: () => void
  /** Why it cannot run on this selection: the button is disabled and says so in its tooltip. */
  disabled?: string
}

/** Part of the selection that can be kept on its own, such as a layer or a type. */
export interface SelectionBarGroup {
  id: string
  label: string
  count: number
}

export interface SelectionBarProps {
  count: number
  actions: readonly SelectionBarAction[]
  onClear: () => void
  /** What the count is made of. With two or more, the count opens a list of them. */
  groups?: readonly SelectionBarGroup[]
  /** Keeps one group and drops the rest. */
  onKeepGroup?: (id: string) => void
  /** Below this width of the view, in pixels, the actions show icons only. */
  iconsOnlyBelow?: number
}

const NO_GROUPS: readonly SelectionBarGroup[] = []

/** Centres the bar and is measured; presses beside the bar go to the view under it. */
const trackStyle: CSSProperties = { position: 'absolute', left: 8, right: 8, bottom: 12, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }

const barStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 'var(--space-xs)',
  padding: 'var(--space-xs)',
  borderRadius: 4,
  border: '1px solid var(--color-glass-border)',
  background: 'var(--color-bg-secondary)',
  pointerEvents: 'auto',
}

const countStyle: CSSProperties = { fontFamily: 'var(--font-sans)', fontSize: 11, fontWeight: 600, letterSpacing: '0.02em', padding: '0 var(--space-sm)', whiteSpace: 'nowrap', color: 'var(--color-text-primary)' }

const ROW_HEIGHT = 26
const LIST_CHROME_HEIGHT = 40

function Count({ text, groups, onKeepGroup }: { text: string; groups: readonly SelectionBarGroup[]; onKeepGroup: (id: string) => void }) {
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  return (
    <>
      <ToolbarButton ref={anchor} size="row" icon={null} label={text} menu={{ haspopup: 'menu', open }} onClick={() => setOpen(o => !o)} />
      <Flyout
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={anchor}
        side="below"
        ariaLabel="Keep only"
        width={240}
        estimatedHeight={LIST_CHROME_HEIGHT + ROW_HEIGHT * Math.min(groups.length, 10)}
        items={groups.map(g => ({ id: g.id, label: g.label, shortcut: g.count.toLocaleString(), section: 'Keep only' }))}
        onSelect={id => { setOpen(false); onKeepGroup(id) }}
      />
    </>
  )
}

/**
 * What is selected in a map, a graph or a table and what can be done with it, over the bottom of
 * the view. Put it in a positioned box the size of the view and render it only while something is
 * selected.
 */
export function SelectionBar({ count, actions, onClear, groups = NO_GROUPS, onKeepGroup, iconsOnlyBelow = 560 }: SelectionBarProps) {
  const track = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    const el = track.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < iconsOnlyBelow))
    observer.observe(el)
    return () => observer.disconnect()
  }, [iconsOnlyBelow])
  const text = `${count.toLocaleString()} selected`
  return (
    <div ref={track} style={trackStyle}>
      <div role="toolbar" aria-label="Selection" style={barStyle}>
        <span aria-live="polite" style={{ display: 'flex' }}>
          {groups.length > 1 && onKeepGroup ? <Count text={text} groups={groups} onKeepGroup={onKeepGroup} /> : <span style={countStyle}>{text}</span>}
        </span>
        {actions.map(a => <ToolbarButton key={a.id} size="row" iconOnly={narrow} icon={a.icon} label={a.label} disabled={a.disabled !== undefined} title={a.disabled} onClick={a.run} />)}
        <ToolbarButton size="row" iconOnly icon={<TbX />} label="Clear selection" onClick={onClear} />
      </div>
    </div>
  )
}
