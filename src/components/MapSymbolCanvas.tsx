/**
 * The symbol editor's canvas: the symbol, large, with a box round the selected layer. Dragging the
 * layer moves it, a corner resizes it about its centre, and the knob turns it. Positions catch on
 * the centre lines and rotation on every 15°, so a straight, centred layer is easy to hit.
 */
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { MAP_SYMBOL_LIMITS, type MapSymbolIcon, type MapSymbolLayer } from './MapSymbol.helpers.js'
import { MapSymbolMarks } from './MapSymbolMarks.js'
import { MAP_SURFACE } from '../internal/mapSurface.js'
import { useHostDocument } from '../internal/hostDocument.js'

interface MapSymbolCanvasProps {
  layers: readonly MapSymbolLayer[]
  icons: readonly MapSymbolIcon[]
  color: string
  selected: MapSymbolLayer | undefined
  onSelect: (id: string) => void
  onChange: (id: string, patch: Partial<MapSymbolLayer>) => void
}

/** The canvas in its own units, and the symbol's size in them. */
const VIEW = { w: 480, h: 450 }
const SYMBOL = 250
const HANDLE = 9
const KNOB_REACH = 20
/** How close, in percent and degrees, a drag catches on a centre line or a 15° step. */
const OFFSET_CATCH = 3
const TURN_CATCH = 4

type Gesture = 'move' | 'resize' | 'rotate'
interface Point { x: number; y: number }

const clamp = (value: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, value))
const catchZero = (value: number) => (Math.abs(value) <= OFFSET_CATCH ? 0 : value)

/** The change a drag makes to a layer, from where it was pressed to where the pointer is, in
 *  percent of the symbol from its centre, up positive. */
export function dragMapSymbolLayer(gesture: Gesture, layer: MapSymbolLayer, from: Point, to: Point): Partial<MapSymbolLayer> {
  if (gesture === 'move') {
    return {
      x: clamp(catchZero(Math.round(layer.x + to.x - from.x)), MAP_SYMBOL_LIMITS.offset),
      y: clamp(catchZero(Math.round(layer.y + to.y - from.y)), MAP_SYMBOL_LIMITS.offset),
    }
  }
  const dx = to.x - layer.x
  const dy = to.y - layer.y
  if (gesture === 'resize') {
    // The pointer in the layer's own turned frame: a corner is as far along x as along y.
    const a = (layer.rotation * Math.PI) / 180
    const reach = Math.max(Math.abs(dx * Math.cos(a) - dy * Math.sin(a)), Math.abs(dx * Math.sin(a) + dy * Math.cos(a)))
    return { size: clamp(Math.round(2 * reach), MAP_SYMBOL_LIMITS.size) }
  }
  const degrees = Math.round((Math.atan2(dx, dy) * 180) / Math.PI)
  const step = Math.round(degrees / 15) * 15
  return { rotation: Math.abs(degrees - step) <= TURN_CATCH ? step : degrees }
}

/** The box, corners and knob of the selected layer. */
function SelectionBox({ layer, onGrab }: { layer: MapSymbolLayer; onGrab: (gesture: Gesture, e: ReactPointerEvent) => void }) {
  const half = (layer.size / 200) * SYMBOL
  const line = { fill: 'none', stroke: 'white', strokeWidth: 1.5 }
  return (
    <g transform={`translate(${(layer.x / 100) * SYMBOL} ${(-layer.y / 100) * SYMBOL}) rotate(${layer.rotation})`} fill="white">
      <path d={`M0,${-half}V${-half - KNOB_REACH}`} {...line} />
      <rect x={-half} y={-half} width={2 * half} height={2 * half} {...line} pointerEvents="none" />
      <circle data-handle="rotate" cy={-half - KNOB_REACH} r={6} style={{ cursor: 'grab' }} onPointerDown={e => onGrab('rotate', e)} />
      {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => (
        <rect
          key={`${x}${y}`}
          data-handle="resize"
          x={x * half - HANDLE / 2}
          y={y * half - HANDLE / 2}
          width={HANDLE}
          height={HANDLE}
          rx={2}
          style={{ cursor: x === y ? 'nwse-resize' : 'nesw-resize' }}
          onPointerDown={e => onGrab('resize', e)}
        />
      ))}
    </g>
  )
}

export function MapSymbolCanvas({ layers, icons, color, selected, onSelect, onChange }: MapSymbolCanvasProps) {
  const doc = useHostDocument()
  const svgRef = useRef<SVGSVGElement>(null)
  const stopRef = useRef<() => void>(() => {})
  useEffect(() => () => stopRef.current(), [])

  /** Where the pointer is, in percent of the symbol from its centre. The SVG fits its view inside
   *  its box and centres it. */
  const pointAt = (e: { clientX: number; clientY: number }): Point => {
    const box = svgRef.current!.getBoundingClientRect()
    const percent = (100 * Math.max(VIEW.w / box.width, VIEW.h / box.height)) / SYMBOL
    return { x: (e.clientX - box.left - box.width / 2) * percent, y: (box.top + box.height / 2 - e.clientY) * percent }
  }

  const grab = (gesture: Gesture, layer: MapSymbolLayer, e: ReactPointerEvent) => {
    if (e.button !== 0) return
    e.preventDefault()
    onSelect(layer.id)
    const from = pointAt(e)
    const move = (ev: PointerEvent) => onChange(layer.id, dragMapSymbolLayer(gesture, layer, from, pointAt(ev)))
    const stop = () => {
      doc.removeEventListener('pointermove', move)
      doc.removeEventListener('pointerup', stop)
      doc.removeEventListener('pointercancel', stop)
    }
    stopRef.current()
    stopRef.current = stop
    doc.addEventListener('pointermove', move)
    doc.addEventListener('pointerup', stop)
    doc.addEventListener('pointercancel', stop)
  }

  return (
    <svg
      ref={svgRef}
      role="img"
      aria-label="Symbol"
      viewBox={`${-VIEW.w / 2} ${-VIEW.h / 2} ${VIEW.w} ${VIEW.h}`}
      style={{ display: 'block', width: '100%', height: '100%', minHeight: VIEW.h, background: MAP_SURFACE, borderRadius: 6, touchAction: 'none' }}
    >
      <path d={`M${-VIEW.w / 2},0H${VIEW.w / 2}M0,${-VIEW.h / 2}V${VIEW.h / 2}`} stroke="white" strokeOpacity={0.07} />
      <g style={{ cursor: 'move' }}>
        <MapSymbolMarks layers={layers} icons={icons} color={color} px={SYMBOL} onLayerPointerDown={(layer, e) => grab('move', layer, e)} />
      </g>
      {selected && !selected.hidden && <SelectionBox layer={selected} onGrab={(gesture, e) => grab(gesture, selected, e)} />}
    </svg>
  )
}
