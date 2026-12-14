/**
 * SortableList — a generic drag-to-reorder list over dnd-kit, so no caller hand-rolls its own
 * `DndContext`/`SortableContext`.
 *
 * Drag activation: by default (`dragMode="handle"`) only a dedicated handle starts a drag, because
 * rows full of text inputs (URL, caption, title) would otherwise fight click-to-focus inside those
 * fields. `dragMode="row"` puts the drag activation on the row container itself and gives the
 * `PointerSensor` an 8px activation distance, so a plain click on a control inside the row still
 * fires while a deliberate drag reorders. Use it only for rows with no free-text inputs: a click
 * on a dropdown or typing in a text input can still be taken as a drag. `'handle'` mode's sensor
 * is a bare `useSensor(PointerSensor)`.
 *
 * Sensors — `KeyboardSensor` makes the handle
 * a real, focusable `<button>` that Tab reaches, with Space/Arrow/Esc driving reorder via dnd-kit's
 * own built-in keyboard machinery (`sortableKeyboardCoordinates`) — no custom announcement logic.
 *
 * `@dnd-kit/utilities` (a dependency of `@dnd-kit/sortable`) supplies `CSS.Transform.toString`.
 */
import type { CSSProperties, ReactNode } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { TbGripVertical } from 'react-icons/tb'
import { Button } from './Button.js'
import { buildSortableReorder } from './SortableList.helpers.js'

export interface SortableListProps<T> {
  items: T[]
  getId: (item: T) => string
  onReorder: (next: T[]) => void
  renderItem: (item: T, index: number) => ReactNode
  itemLabel: string
  gap?: number
  /**
   * `'handle'` (default) spreads drag activation onto a dedicated grip button only — unchanged
   * behavior for existing consumers. `'row'` spreads it onto the whole row container instead and
   * renders NO grip button, for rows whose interactive children are protected by the 8px pointer
   * activation-distance threshold instead of a separate handle element.
   */
  dragMode?: 'handle' | 'row'
}

export function SortableList<T>({
  items,
  getId,
  onReorder,
  renderItem,
  itemLabel,
  gap = 8, // var(--space-sm)'s value
  dragMode = 'handle',
}: SortableListProps<T>) {
  const sensors = useSensors(
    // The 8px activation-distance constraint is only applied in 'row' mode — see the module doc
    // header. 'handle' mode keeps the bare, option-less sensor so existing consumers are untouched.
    useSensor(PointerSensor, dragMode === 'row' ? { activationConstraint: { distance: 8 } } : undefined),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const onDragEnd = buildSortableReorder(items, getId, onReorder)
  const ids = items.map(getId)

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div style={{ display: 'flex', flexDirection: 'column', gap }}>
          {items.map((item, index) => (
            <SortableRow key={getId(item)} id={getId(item)} index={index} total={items.length} itemLabel={itemLabel} dragMode={dragMode}>
              {renderItem(item, index)}
            </SortableRow>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}

function SortableRow({
  id,
  index,
  total,
  itemLabel,
  dragMode,
  children,
}: {
  id: string
  index: number
  total: number
  itemLabel: string
  dragMode: 'handle' | 'row'
  children: ReactNode
}) {
  const { attributes, listeners, setNodeRef: setRef, transform, transition, isDragging } = useSortable({ id })

  const rowStyle: CSSProperties = {
    // Compositor-safe only: transform (dnd-kit position tracking) + opacity + a STATIC
    // (non-animated) boxShadow swap while dragging. No top/left/margin animation.
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    boxShadow: isDragging ? 'var(--shadow-standard)' : undefined,
    display: 'flex',
    alignItems: 'flex-start',
    gap: 'var(--space-sm)',
    cursor: dragMode === 'row' ? (isDragging ? 'grabbing' : 'grab') : undefined,
  }

  // 'row' mode spreads dnd-kit's drag-activation props onto the row container itself (this is what
  // supplies aria-roledescription="sortable" and the pointer/keyboard listeners); 'handle' mode
  // spreads nothing here — the grip Button below is the sole spread target instead.
  //
  // dnd-kit's own KeyboardSensor
  // activator (`KeyboardSensor.activators[0].handler`, @dnd-kit/core) is supposed to no-op unless
  // `event.target === activator` — but that guard is written as
  // `if (activator && event.target !== activator) return false`, so when no drag is active yet
  // `active.activatorNode.current` (`activator`) is `null`, the `activator &&` short-circuits, the
  // target check never runs, and `event.preventDefault()` fires unconditionally for every Space/
  // Enter keydown that bubbles up from ANY descendant — including a free-text `<input>` nested
  // inside the row, which would eat every space typed into a text input in a row. `'handle'` mode is
  // unaffected — its listeners are spread on a dedicated `<button>`, never on an ancestor of a text
  // input. So `listeners.onKeyDown` is wrapped: dnd-kit's activation handler only runs when the
  // keydown's REAL target is a non-form-control element (i.e. the row background itself, reached by
  // Tab) — a keydown whose target is an INPUT/SELECT/TEXTAREA/BUTTON is left alone entirely so the
  // browser's normal typing/activation behavior for that control is never intercepted.
  const isFormControlTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false
    return ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(target.tagName)
  }
  const rowDragProps =
    dragMode === 'row'
      ? {
          ...attributes,
          ...listeners,
          onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
            if (isFormControlTarget(event.target)) return
            listeners?.onKeyDown?.(event)
          },
        }
      : {}

  return (
    <div ref={setRef} style={rowStyle} {...rowDragProps}>
      {dragMode === 'handle' && (
        /* Drag handle — the ONLY element {...attributes} {...listeners} is spread onto in this
           mode. Whole-row activation (the GIS-row precedent) would fight click-to-focus inside
           this row's text inputs, so activation is restricted to this dedicated, focusable handle
           button. aria-roledescription="sortable" comes from dnd-kit's {...attributes}; do not
           also set it explicitly here — the spread overwrites it (TS2783). */
        <Button
          type="button"
          size="xs"
          variant="ghost"
          icon={<TbGripVertical />}
          aria-label={`Reorder ${itemLabel}, item ${index + 1} of ${total}`}
          style={{ cursor: isDragging ? 'grabbing' : 'grab', flexShrink: 0 }}
          {...attributes}
          {...listeners}
        />
      )}
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  )
}
