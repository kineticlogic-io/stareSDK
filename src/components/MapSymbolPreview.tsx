/**
 * MapSymbolPreview — draws a layered map symbol, on a map-coloured tile by default.
 *
 * The tile is the same in light and dark: a symbol is map content, and its colours are judged
 * against the map it will sit on. `background={false}` draws the symbol alone.
 */
import type { MapSymbolIcon, MapSymbolLayer } from './MapSymbol.helpers.js'
import { MapSymbolMarks } from './MapSymbolMarks.js'
import { MAP_SURFACE } from '../internal/mapSurface.js'

export interface MapSymbolPreviewProps {
  /** Top layer first. */
  layers: readonly MapSymbolLayer[]
  icons: readonly MapSymbolIcon[]
  /** The layer style's colour, for the layers that take it. */
  color: string
  /** The tile's size in px. Default 48. */
  size?: number
  /** Degrees clockwise from north, for the layers that turn with it. Default 0. */
  heading?: number
  background?: boolean
  /** Names the symbol; without one it is decorative. */
  'aria-label'?: string
}

/** How much of the tile the symbol's own size takes, leaving room for layers that reach past it. */
const FILL = 0.68

export function MapSymbolPreview({ layers, icons, color, size = 48, heading, background = true, 'aria-label': ariaLabel }: MapSymbolPreviewProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      style={{ display: 'block', flexShrink: 0, borderRadius: 4, background: background ? MAP_SURFACE : undefined }}
    >
      <MapSymbolMarks layers={layers} icons={icons} color={color} heading={heading} px={size * (background ? FILL : 1)} />
    </svg>
  )
}
