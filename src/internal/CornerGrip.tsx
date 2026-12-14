import type { PointerEvent } from 'react'
import { TbChevronDownRight } from 'react-icons/tb'

interface CornerGripProps {
  /** Accessible name, e.g. "Resize modal". */
  label: string
  /** Distance from the bottom-right corner, px. */
  inset: number
  /** The grip's square size, px. */
  size: number
  iconSize: number
  onPointerDown: (e: PointerEvent<HTMLDivElement>) => void
}

/** The bottom-right corner resize grip that `Modal` and `DraggablePopup` share. */
export function CornerGrip({ label, inset, size, iconSize, onPointerDown }: CornerGripProps) {
  return (
    <div
      role="separator"
      aria-label={label}
      onPointerDown={onPointerDown}
      style={{
        position: 'absolute',
        right: inset,
        bottom: inset,
        width: size,
        height: size,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'nwse-resize',
        color: 'var(--color-text-secondary)',
        opacity: 0.7,
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      <TbChevronDownRight size={iconSize} />
    </div>
  )
}
