/**
 * The layered map symbol: its shape outlines, its layer type and the helpers every drawer of one
 * shares. A symbol is a list of layers, top layer first. Everything about a layer is relative to
 * the symbol, so one symbol draws the same at any size.
 */
import type { ComponentType } from 'react'

export type MapSymbolShape = 'circle' | 'square' | 'diamond' | 'pin' | 'hexagon' | 'triangle' | 'pointer' | 'ring'

/** Every shape: an SVG path in a box from -50 to 50, filled with the even-odd rule. */
export const MAP_SYMBOL_SHAPES: readonly { id: MapSymbolShape; label: string; path: string }[] = [
  { id: 'circle', label: 'Circle', path: 'M50,0A50,50 0 1 1 -50,0A50,50 0 1 1 50,0Z' },
  { id: 'square', label: 'Square', path: 'M-30,-45H30A15,15 0 0 1 45,-30V30A15,15 0 0 1 30,45H-30A15,15 0 0 1 -45,30V-30A15,15 0 0 1 -30,-45Z' },
  { id: 'diamond', label: 'Diamond', path: 'M4.95,-47.38L47.38,-4.95A7,7 0 0 1 47.38,4.95L4.95,47.38A7,7 0 0 1 -4.95,47.38L-47.38,4.95A7,7 0 0 1 -47.38,-4.95L-4.95,-47.38A7,7 0 0 1 4.95,-47.38Z' },
  { id: 'pin', label: 'Pin', path: 'M0,50C-9,28 -36,14 -36,-14A36,36 0 1 1 36,-14C36,14 9,28 0,50Z' },
  { id: 'hexagon', label: 'Hexagon', path: 'M0,-50L43.3,-25V25L0,50L-43.3,25V-25Z' },
  { id: 'triangle', label: 'Triangle', path: 'M0,-46L48,40H-48Z' },
  { id: 'pointer', label: 'Pointer', path: 'M0,-50L46,36L0,18L-46,36Z' },
  { id: 'ring', label: 'Ring', path: 'M50,0A50,50 0 1 1 -50,0A50,50 0 1 1 50,0ZM40,0A40,40 0 1 0 -40,0A40,40 0 1 0 40,0Z' },
]

interface MapSymbolLayerBase {
  /** Unique within the symbol. */
  id: string
  hidden: boolean
  /** Percent of the symbol's size. */
  size: number
  /** Offset from the symbol's centre, percent of its size: right and up are positive. */
  x: number
  y: number
  /** Degrees clockwise, about the layer's own centre. */
  rotation: number
  /** Whether the layer turns about the symbol's centre with the feature's heading. */
  turnsWithHeading: boolean
  /** `#rrggbb`, or `null` for the colour the layer style gives the feature. */
  color: string | null
  /** 0 to 1. */
  opacity: number
}

export interface MapSymbolShapeLayer extends MapSymbolLayerBase {
  kind: 'shape'
  shape: MapSymbolShape
  /** `#rrggbb`. */
  outlineColor: string
  /** Screen pixels, whatever the symbol's size; 0 draws none. */
  outlineWidth: number
}

export interface MapSymbolIconLayer extends MapSymbolLayerBase {
  kind: 'icon'
  /** A `MapSymbolIcon` name. */
  icon: string
}

export type MapSymbolLayer = MapSymbolShapeLayer | MapSymbolIconLayer

/** One icon of the app's catalog. */
export interface MapSymbolIcon {
  name: string
  label: string
  /** The heading it is listed under. */
  category: string
  /** Draws it in one colour, `size` px square (a `react-icons` component fits). */
  Icon: ComponentType<{ size?: number | string; color?: string }>
}

/** A saved symbol. */
export interface MapSymbolFavorite {
  id: string
  layers: MapSymbolLayer[]
}

/** The least and most a layer's settings take. */
export const MAP_SYMBOL_LIMITS = {
  size: { min: 5, max: 150 },
  offset: { min: -100, max: 100 },
  rotation: { min: -180, max: 180 },
  outlineWidth: { min: 0, max: 10 },
} as const

// eslint-disable-next-line no-restricted-syntax -- map symbol data, drawn the same in every theme
export const MAP_SYMBOL_INK = '#0b1320'

/** An id no layer of the symbol has. */
function freeLayerId(layers: readonly MapSymbolLayer[]): string {
  let n = layers.length + 1
  while (layers.some(l => l.id === `layer-${n}`)) n++
  return `layer-${n}`
}

const NEW_LAYER = { hidden: false, size: 50, x: 0, y: 0, rotation: 0, turnsWithHeading: false, opacity: 1 } as const

/** A new shape layer, in the layer style's colour. */
export function newMapSymbolShape(layers: readonly MapSymbolLayer[], shape: MapSymbolShape): MapSymbolShapeLayer {
  return { ...NEW_LAYER, id: freeLayerId(layers), kind: 'shape', shape, color: null, outlineColor: MAP_SYMBOL_INK, outlineWidth: 1.5 }
}

/** A new icon layer. */
export function newMapSymbolIcon(layers: readonly MapSymbolLayer[], icon: string): MapSymbolIconLayer {
  return { ...NEW_LAYER, id: freeLayerId(layers), kind: 'icon', icon, color: MAP_SYMBOL_INK }
}

/** A copy of a layer of the symbol, under its own id. */
export function copyMapSymbolLayer(layers: readonly MapSymbolLayer[], layer: MapSymbolLayer): MapSymbolLayer {
  return { ...layer, id: freeLayerId(layers) }
}

/** Whether two symbols look the same: the same layers in the same order, whatever their ids. */
export function sameMapSymbol(a: readonly MapSymbolLayer[], b: readonly MapSymbolLayer[]): boolean {
  return a.length === b.length && a.every((layer, i) => {
    const other: Record<string, unknown> = { ...b[i] }
    const own = Object.entries(layer)
    return own.length === Object.keys(other).length && own.every(([key, value]) => key === 'id' || other[key] === value)
  })
}

/** What a layer is called in the list: its shape's or its icon's label. */
export function mapSymbolLayerLabel(layer: MapSymbolLayer, icons: readonly MapSymbolIcon[]): string {
  return layer.kind === 'shape'
    ? MAP_SYMBOL_SHAPES.find(s => s.id === layer.shape)?.label ?? layer.shape
    : icons.find(i => i.name === layer.icon)?.label ?? layer.icon
}

/** The SVG transform that places a layer in a symbol `px` across and centred on the origin. */
export function mapSymbolLayerTransform(layer: MapSymbolLayer, px: number, headingDeg = 0): string {
  const turn = layer.turnsWithHeading ? `rotate(${headingDeg}) ` : ''
  return `${turn}translate(${(layer.x / 100) * px} ${(-layer.y / 100) * px}) rotate(${layer.rotation})`
}
