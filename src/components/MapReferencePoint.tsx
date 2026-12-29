/**
 * MapReferencePoint — shows the person where a map has just gone: a ring that pulses three times
 * and, for a place that is not a feature, a marker that stays until its × is pressed.
 *
 * It draws around its container's origin, so the app puts it in the zero-size element its map
 * engine keeps at the point. Only the × takes the pointer, and a press on it never reaches the map.
 */
import { useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from 'react'
import { TbX } from 'react-icons/tb'

export interface MapReferencePointProps {
  /** The ring's colour: a map colour, so it is the same in every theme. */
  color: string
  /** The map symbol standing on the point by its bottom centre; without one only the ring shows. */
  marker?: ReactNode
  /** Takes the marker away; its × shows with it. */
  onDismiss?: () => void
  /** The ring has finished pulsing and is gone. */
  onFlashEnd?: () => void
}

/** Three one-second pulses; with reduced motion the ring holds still for as long. */
const FLASH_MS = 3000

const stop = (e: SyntheticEvent) => e.stopPropagation()

/** The × at the marker's top right corner. */
function DismissButton({ onDismiss }: { onDismiss: () => void }) {
  return (
    <button
      type="button"
      className="ui-map-reference__dismiss"
      aria-label="Dismiss marker"
      title="Dismiss marker"
      onPointerDown={stop}
      onMouseDown={stop}
      onTouchStart={stop}
      onDoubleClick={stop}
      onClick={e => { e.stopPropagation(); onDismiss() }}
    >
      <TbX size={12} aria-hidden />
    </button>
  )
}

export function MapReferencePoint({ color, marker, onDismiss, onFlashEnd }: MapReferencePointProps) {
  const [flashing, setFlashing] = useState(true)
  const flashEnd = useRef(onFlashEnd)
  useEffect(() => { flashEnd.current = onFlashEnd }, [onFlashEnd])
  useEffect(() => {
    const timer = setTimeout(() => {
      setFlashing(false)
      flashEnd.current?.()
    }, FLASH_MS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div className="ui-map-reference">
      {flashing && <span aria-hidden="true" className="ui-map-reference__ring" style={{ borderColor: color }} />}
      {marker && (
        <div className="ui-map-reference__marker">
          {marker}
          {onDismiss && <DismissButton onDismiss={onDismiss} />}
        </div>
      )}
    </div>
  )
}
