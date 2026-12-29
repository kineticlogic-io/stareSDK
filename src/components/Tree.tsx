import type { CSSProperties, ReactNode } from 'react'
import { useId, useState } from 'react'
import { TbChevronRight, TbEye, TbEyeOff, TbSquare, TbSquareCheckFilled, TbSquareMinusFilled } from 'react-icons/tb'
import { Button } from './Button.js'
import { KebabMenu, type KebabMenuItem } from './KebabMenu.js'
import { Tooltip } from './Tooltip.js'

/**
 * ui/Tree — generic collapsible, multi-select checkbox tree.
 *
 * Intentionally domain-agnostic: no external-integration-specific props or copy.
 * Fits any title-only hierarchical picker (e.g. a service's layer capabilities).
 *
 * Fully controlled: `checkedIds`/`expandedIds` are owned by the caller. The only
 * internal state is transient per-row hover (purely visual, never read by a
 * parent). Callers wanting a "top-level expanded by default" initial state should
 * seed `expandedIds` accordingly before first render — this component does not
 * apply any default expansion itself.
 *
 * Tri-state checkbox semantics: checking a node checks itself (if not disabled)
 * and every non-disabled descendant; unchecking inverts. A node's displayed state
 * is 'checked' only when itself + every non-disabled descendant are checked,
 * 'indeterminate' when some but not all are, else 'unchecked'. Disabled nodes are
 * excluded entirely from this computation and always render a static, inert
 * checkbox — clicking one is a no-op.
 *
 * `onCheckedChange` is called once per affected node id (not batched into a single
 * array) so the caller's state updater should use the functional `setState(prev
 * => ...)` form — multiple synchronous calls during one cascade must each see the
 * previous call's result.
 *
 * `selectable='single'` is a row-click selection mode (row click + Enter/Space +
 * `aria-selected` + the `--highlight-bg` active lift). It adds no click handler and no
 * cascade math to the `selectable='multi'` and `selectable='none'` render paths.
 *
 * `variant='contents'` is the contents list of a map or a graph: UI-font rows, those with children
 * in semibold. In either variant a node may carry a symbol (`icon`), quiet text at the row's right
 * (`note`), an eye (`shown`, reported through `onShownChange`) and a kebab (`menu`); a press on the
 * eye or the kebab never selects the row.
 *
 * Descriptions: a node's optional `description` shows in a {@link Tooltip}
 * while its row is hovered (following the pointer) or keyboard-focused (below the row), and the
 * row points at it with `aria-describedby`. A node with a description drops the native `title`
 * on its label so the two never show together.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TreeNode {
  id: string
  title: string
  children?: TreeNode[]
  disabled?: boolean
  disabledReason?: string
  name?: string
  bbox?: [number, number, number, number]
  /** Shown in a tooltip while the row is hovered or focused. */
  description?: string
  /** A symbol before the title. */
  icon?: ReactNode
  /** Quiet text at the row's right, such as a count. */
  note?: string
  /** Whether what the row stands for is drawn. Set it to give the row an eye. */
  shown?: boolean
  /** The row's kebab. */
  menu?: KebabMenuItem[]
}

export type TreeSelectable = 'none' | 'single' | 'multi'

export interface TreeProps {
  nodes: TreeNode[]
  /** `picker` (default) or `contents`, the contents list of a map or graph. */
  variant?: 'picker' | 'contents'
  /** Names the tree. */
  ariaLabel?: string
  /** Called when a row's eye is pressed. */
  onShownChange?: (id: string, shown: boolean) => void
  selectable: TreeSelectable
  checkedIds: Set<string>
  onCheckedChange: (id: string, checked: boolean) => void
  expandedIds: Set<string>
  onExpandedChange: (id: string, expanded: boolean) => void
  /**
   * The currently active node id. Read only when `selectable === 'single'`;
   * ignored for `'multi'`/`'none'`. Optional: multi-select callers leave it out.
   */
  selectedId?: string | null
  /**
   * Called with a node's id when its row is clicked, or Enter/Space is pressed while it is
   * focused. Read only when `selectable === 'single'` — never invoked for
   * `'multi'`/`'none'`, and never invoked for a `disabled` node. Optional: multi-select
   * callers leave it out.
   */
  onSelect?: (id: string) => void
}

type CheckState = 'checked' | 'indeterminate' | 'unchecked'

// ---------------------------------------------------------------------------
// Named-constant tables (Badge SIZE_STYLES idiom) — no hardcoded literals
// scattered through the render tree.
// ---------------------------------------------------------------------------

/** Row rhythm — matches layerRowMainLine's 28px row height. */
const ROW_HEIGHT = 28
/** Per-depth indent — mirrors the `--space-md` (16px) token. */
const INDENT_PER_DEPTH = 16
/** Chevron/leaf-spacer hit-area width — matches layerRowChevron's 22px convention. */
const EXPANDER_WIDTH = 22

const CHECK_ICON: Record<CheckState, typeof TbSquare> = {
  checked: TbSquareCheckFilled,
  indeterminate: TbSquareMinusFilled,
  unchecked: TbSquare,
}

const CHECK_COLOR: Record<CheckState, string> = {
  checked: 'var(--color-accent)',
  indeterminate: 'var(--color-accent)',
  unchecked: 'var(--color-text-secondary)',
}

const CHECK_OPACITY: Record<CheckState, number> = {
  checked: 1,
  indeterminate: 0.7,
  unchecked: 1,
}

const TITLE_WEIGHT: Record<'checked' | 'unchecked', number> = {
  checked: 600,
  unchecked: 400,
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const rowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  minHeight: ROW_HEIGHT,
  gap: 4,
  paddingRight: 4,
  borderRadius: 4,
}

const expanderStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: EXPANDER_WIDTH,
  height: ROW_HEIGHT,
  flexShrink: 0,
  cursor: 'pointer',
  color: 'var(--color-text-secondary)',
  transition: 'transform 0.15s',
  fontSize: 13,
}

const checkboxStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 18,
  height: ROW_HEIGHT,
  flexShrink: 0,
  fontSize: 13,
}

const titleColumnStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  minHeight: ROW_HEIGHT,
  minWidth: 0,
  flex: 1,
  padding: '2px 0',
}

const titleStyle: CSSProperties = {
  fontFamily: 'var(--font-mono)',
  fontSize: 10,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  color: 'var(--color-text-primary)',
}

/** The title in a `contents` tree. */
const contentsTitleStyle: CSSProperties = { fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 500 }

const iconStyle: CSSProperties = {
  display: 'inline-flex',
  justifyContent: 'center',
  width: 18,
  flexShrink: 0,
  color: 'var(--color-text-secondary)',
}

const noteStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: 11,
  color: 'var(--color-text-secondary)',
  whiteSpace: 'nowrap',
}

const disabledReasonStyle: CSSProperties = {
  fontFamily: 'var(--font-mono)',
  fontSize: 10,
  color: 'var(--color-text-secondary)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
}

// ---------------------------------------------------------------------------
// Selection helpers
// ---------------------------------------------------------------------------

/** Every non-disabled id in `node`'s subtree, including `node` itself. */
function selectableIds(node: TreeNode): string[] {
  const self = node.disabled ? [] : [node.id]
  const kids = (node.children ?? []).flatMap(selectableIds)
  return [...self, ...kids]
}

function checkState(node: TreeNode, checkedIds: Set<string>): CheckState {
  const ids = selectableIds(node)
  if (ids.length === 0) return 'unchecked'
  const checkedCount = ids.filter(id => checkedIds.has(id)).length
  if (checkedCount === 0) return 'unchecked'
  if (checkedCount === ids.length) return 'checked'
  return 'indeterminate'
}

// ---------------------------------------------------------------------------
// Row (recursive)
// ---------------------------------------------------------------------------

interface TreeRowProps {
  node: TreeNode
  depth: number
  tree: Omit<TreeProps, 'nodes' | 'ariaLabel'>
}

/** The row's note, eye and kebab. */
function RowActions({ node, onShownChange }: { node: TreeNode; onShownChange: TreeProps['onShownChange'] }) {
  const { note, shown, menu, title } = node
  return (
    <>
      {note && <span style={noteStyle}>{note}</span>}
      {shown !== undefined && (
        <span onClick={e => e.stopPropagation()}>
          <Button size="xs" variant="ghost" icon={shown ? <TbEye /> : <TbEyeOff />} aria-label={`${shown ? 'Hide' : 'Show'} ${title}`} title={shown ? 'Hide' : 'Show'} onClick={() => onShownChange?.(node.id, !shown)} />
        </span>
      )}
      {menu && <KebabMenu label={`${title} options`} menuLabel={`${title} menu`} align="end" items={menu} />}
    </>
  )
}

/** The title's look: by check state in a picker, by whether the row holds others in a contents list. */
function titleLook(node: TreeNode, contents: boolean, checked: boolean, active: boolean): CSSProperties {
  if (contents) return { ...titleStyle, ...contentsTitleStyle, ...(node.children?.length ? { fontWeight: 600 } : {}), ...(node.shown === false ? { color: 'var(--color-text-secondary)' } : {}) }
  return { ...titleStyle, fontWeight: TITLE_WEIGHT[checked ? 'checked' : 'unchecked'], ...(active ? { color: 'var(--color-accent)' } : {}) }
}

/** A row's description tooltip: follows the pointer, or sits under the row when it takes focus. */
function useDescriptionTip(description: string | undefined) {
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null)
  const tipId = useId()
  const tipHandlers = description
    ? {
        onMouseMove: (e: React.MouseEvent) => setTip({ x: e.clientX, y: e.clientY }),
        onFocus: (e: React.FocusEvent<HTMLDivElement>) => {
          if (e.target !== e.currentTarget) return
          const r = e.currentTarget.getBoundingClientRect()
          setTip({ x: r.left + INDENT_PER_DEPTH, y: r.bottom + INDENT_PER_DEPTH })
        },
        onBlur: () => setTip(null),
        'aria-describedby': tip ? tipId : undefined,
      }
    : {}
  return { tip, tipId, setTip, tipHandlers }
}

function Expander({ node, hasChildren, expanded, onToggle }: { node: TreeNode; hasChildren: boolean; expanded: boolean; onToggle: (e: React.MouseEvent) => void }) {
  if (!hasChildren) return <span style={{ ...expanderStyle, cursor: 'default' }} aria-hidden />
  return (
    <span
      onClick={onToggle}
      style={{ ...expanderStyle, transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)' }}
      aria-label={expanded ? `Collapse ${node.title}` : `Expand ${node.title}`}
    >
      <TbChevronRight />
    </span>
  )
}

function RowCheckbox({ node, state, onToggle }: { node: TreeNode; state: CheckState; onToggle: (e: React.MouseEvent) => void }) {
  if (node.disabled) {
    return (
      <span
        style={{ ...checkboxStyle, color: 'var(--color-text-secondary)', opacity: 0.3, cursor: 'not-allowed' }}
        aria-hidden
      >
        <TbSquare />
      </span>
    )
  }
  const CheckIcon = CHECK_ICON[state]
  return (
    <span
      onClick={onToggle}
      style={{
        ...checkboxStyle,
        color: CHECK_COLOR[state],
        opacity: CHECK_OPACITY[state],
        cursor: 'pointer',
      }}
      role="checkbox"
      aria-checked={state === 'indeterminate' ? 'mixed' : state === 'checked'}
      aria-label={node.title}
    >
      <CheckIcon />
    </span>
  )
}

function TreeRow({ node, depth, tree }: TreeRowProps) {
  const { variant, selectable, checkedIds, onCheckedChange, expandedIds, onExpandedChange, selectedId, onSelect, onShownChange } = tree
  const [hovered, setHovered] = useState(false)
  const description = node.description || undefined
  const { tip, tipId, setTip, tipHandlers } = useDescriptionTip(description)
  const hasChildren = (node.children?.length ?? 0) > 0
  const expanded = expandedIds.has(node.id)
  const state: CheckState = selectable === 'multi' ? checkState(node, checkedIds) : 'unchecked'
  const hasReason = Boolean(node.disabled && node.disabledReason)
  // Only 'single' selection has an active row.
  const isSingle = selectable === 'single'
  const isActive = isSingle && selectedId === node.id
  const isSelectableSingleRow = isSingle && !node.disabled

  function handleToggleExpand(e: React.MouseEvent) {
    e.stopPropagation()
    onExpandedChange(node.id, !expanded)
  }

  function handleToggleCheck(e: React.MouseEvent) {
    e.stopPropagation()
    if (node.disabled) return
    const nextChecked = state !== 'checked'
    for (const id of selectableIds(node)) onCheckedChange(id, nextChecked)
  }

  function handleSelect() {
    if (node.disabled) return
    onSelect?.(node.id)
  }

  function handleRowKeyDown(e: React.KeyboardEvent) {
    // A key pressed on the row's eye or in its kebab is theirs.
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onSelect?.(node.id)
    }
  }

  return (
    <div>
      <div
        style={{
          ...rowStyle,
          alignItems: hasReason ? 'flex-start' : 'center',
          paddingLeft: depth * INDENT_PER_DEPTH,
          background: isActive ? 'var(--highlight-bg)' : hovered ? 'var(--color-glass-bg)' : 'transparent',
          opacity: node.disabled ? 0.5 : 1,
          ...(isSelectableSingleRow ? { cursor: 'pointer' } : {}),
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => { setHovered(false); setTip(null) }}
        {...tipHandlers}
        onClick={isSingle ? handleSelect : undefined}
        {...(isSelectableSingleRow
          ? { 'aria-selected': isActive, tabIndex: 0, onKeyDown: handleRowKeyDown }
          : {})}
      >
        <Expander node={node} hasChildren={hasChildren} expanded={expanded} onToggle={handleToggleExpand} />

        {selectable === 'multi' && <RowCheckbox node={node} state={state} onToggle={handleToggleCheck} />}

        {node.icon && <span style={iconStyle}>{node.icon}</span>}
        <div style={titleColumnStyle}>
          <span style={titleLook(node, variant === 'contents', state === 'checked', isActive)} title={description ? undefined : node.title}>
            {node.title}
          </span>
          {hasReason && <span style={disabledReasonStyle}>{node.disabledReason}</span>}
        </div>
        <RowActions node={node} onShownChange={onShownChange} />
      </div>
      {description && tip && <Tooltip id={tipId} x={tip.x} y={tip.y} content={description} />}

      {hasChildren && expanded && node.children!.map(child => (
        <TreeRow key={child.id} node={child} depth={depth + 1} tree={tree} />
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tree
// ---------------------------------------------------------------------------

export function Tree({ nodes, ariaLabel, ...tree }: TreeProps) {
  return (
    <div aria-label={ariaLabel} role={ariaLabel ? 'group' : undefined}>
      {nodes.map(node => <TreeRow key={node.id} node={node} depth={0} tree={tree} />)}
    </div>
  )
}
