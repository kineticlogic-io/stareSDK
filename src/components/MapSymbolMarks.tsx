/** A layered symbol's marks, for the preview tile and the editor's canvas. */
import type { PointerEvent } from 'react'
import { MAP_SYMBOL_SHAPES, mapSymbolLayerTransform, type MapSymbolIcon, type MapSymbolLayer } from './MapSymbol.helpers.js'

/** One layer's shape or icon, `px` across and centred on the origin. */
function LayerMark({ layer, icons, color, px }: { layer: MapSymbolLayer; icons: readonly MapSymbolIcon[]; color: string; px: number }) {
  const size = (layer.size / 100) * px
  const fill = layer.color ?? color
  if (layer.kind === 'shape') {
    return (
      <path
        d={MAP_SYMBOL_SHAPES.find(s => s.id === layer.shape)?.path}
        transform={`scale(${size / 100})`}
        fill={fill}
        fillRule="evenodd"
        stroke={layer.outlineWidth > 0 ? layer.outlineColor : 'none'}
        strokeWidth={layer.outlineWidth}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    )
  }
  const Icon = icons.find(i => i.name === layer.icon)?.Icon
  if (!Icon) return null
  return <g transform={`translate(${-size / 2} ${-size / 2})`}><Icon size={size} color={fill} /></g>
}

interface MapSymbolMarksProps {
  layers: readonly MapSymbolLayer[]
  icons: readonly MapSymbolIcon[]
  color: string
  heading?: number
  /** The symbol's own size, in the surrounding SVG's units. */
  px: number
  onLayerPointerDown?: (layer: MapSymbolLayer, event: PointerEvent) => void
}

/** The symbol inside a caller's `<svg>`, centred on the origin: its layers, bottom to top. */
export function MapSymbolMarks({ layers, icons, color, heading = 0, px, onLayerPointerDown }: MapSymbolMarksProps) {
  return (
    <>
      {layers.toReversed().filter(l => !l.hidden).map(l => (
        <g
          key={l.id}
          transform={mapSymbolLayerTransform(l, px, heading)}
          opacity={l.opacity}
          onPointerDown={onLayerPointerDown && (e => onLayerPointerDown(l, e))}
        >
          <LayerMark layer={l} icons={icons} color={color} px={px} />
        </g>
      ))}
    </>
  )
}
