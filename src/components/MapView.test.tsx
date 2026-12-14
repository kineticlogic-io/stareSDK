// @vitest-environment jsdom
/**
 * MapView tests: the pure GeoJSON and bounds helpers, and the `tiles` basemap against a fake
 * MapLibre map (MapLibre needs WebGL, which jsdom lacks) that records sources, layers, layout and
 * controls. React 19 createRoot + act (project convention — no @testing-library/react).
 */
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'

const maps: FakeMap[] = []

class FakeMap {
  sources = new Map<string, unknown>()
  layers: string[] = []
  layout = new Map<string, string>()
  controls: unknown[] = []
  touchZoomRotate = { disableRotation() {} }
  private load?: () => void
  constructor() {
    maps.push(this)
  }
  on(event: string, a: unknown) {
    if (event === 'load') this.load = a as () => void
  }
  fire() {
    this.load?.()
  }
  addSource(id: string, spec: unknown) {
    this.sources.set(id, { ...(spec as object), setData: () => Promise.resolve() })
  }
  getSource(id: string) {
    return this.sources.get(id)
  }
  removeSource(id: string) {
    this.sources.delete(id)
  }
  addLayer(spec: { id: string }, before?: string) {
    const i = before ? this.layers.indexOf(before) : -1
    if (i >= 0) this.layers.splice(i, 0, spec.id)
    else this.layers.push(spec.id)
  }
  removeLayer(id: string) {
    this.layers = this.layers.filter((l) => l !== id)
  }
  setLayoutProperty(layer: string, _prop: string, value: string) {
    this.layout.set(layer, value)
  }
  setPaintProperty() {}
  addControl(c: unknown) {
    this.controls.push(c)
  }
  removeControl(c: unknown) {
    this.controls = this.controls.filter((x) => x !== c)
  }
  getCanvas() {
    return { style: {} }
  }
  fitBounds() {}
  easeTo() {}
  remove() {}
}

vi.mock('maplibre-gl', () => ({
  Map: FakeMap,
  Popup: class {
    remove() {}
  },
  AttributionControl: class {},
}))

const { MapView, areasToGeoJSON, coordinateBounds, linesToGeoJSON, pointBounds, pointsToGeoJSON } = await import('./MapView.js')

let cleanup: (() => void) | null = null
afterEach(() => {
  cleanup?.()
  cleanup = null
  maps.length = 0
})

function mount(tiles?: { url: string; attribution?: string }) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const render = (t?: { url: string; attribution?: string }) =>
    act(() => {
      root.render(<MapView points={[]} aria-label="Map" tiles={t} />)
    })
  render(tiles)
  act(() => maps[0].fire())
  cleanup = () => {
    act(() => root.unmount())
    container.remove()
  }
  return { map: maps[0], render }
}

describe('MapView helpers', () => {
  const points = [
    { id: 'a', latitude: 32.7, longitude: -117.2, color: '#3987e5', label: 'ALPHA' },
    { id: 'b', latitude: 21.3, longitude: -157.9 },
    { id: 'bad', latitude: 95, longitude: 0 },
    { id: 'nan', latitude: Number.NaN, longitude: 0 },
  ]

  it('builds features, skipping invalid coordinates and marking the selection', () => {
    const fc = pointsToGeoJSON(points, 'b', 'DEFAULT')
    expect(fc.features.map((f) => f.properties.id)).toEqual(['a', 'b'])
    expect(fc.features[0].geometry.coordinates).toEqual([-117.2, 32.7])
    expect(fc.features[0].properties).toMatchObject({ color: '#3987e5', label: 'ALPHA', selected: false })
    expect(fc.features[1].properties).toMatchObject({ color: 'DEFAULT', label: 'b', selected: true })
  })

  it('computes bounds for fitting', () => {
    expect(pointBounds(points.slice(0, 2))).toEqual([
      [-157.9, 21.3],
      [-117.2, 32.7],
    ])
    expect(pointBounds([])).toBeNull()
  })

  it('builds areas, dropping invalid coordinates, short holes and areas whose outer ring is too short', () => {
    const square: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 0]]
    const fc = areasToGeoJSON(
      [
        { id: 'zone', rings: [[...square.slice(0, 3), [Number.NaN, 0], [0, 0]], [[0.2, 0.2], [0.4, 0.2]]], color: '#e53935', fillOpacity: 0.5 },
        { id: 'plain', rings: [square] },
        { id: 'short', rings: [[[0, 0], [1, 0], [0, 0]]] },
      ],
      'DEFAULT',
    )
    expect(fc.features.map((f) => f.properties.id)).toEqual(['zone', 'plain'])
    expect(fc.features[0].geometry.coordinates).toEqual([square])
    expect(fc.features[0].properties).toEqual({ id: 'zone', color: '#e53935', fillOpacity: 0.5 })
    expect(fc.features[1].properties).toMatchObject({ color: 'DEFAULT', fillOpacity: 0.25 })
  })

  it('builds lines, dropping invalid coordinates and lines left too short', () => {
    const fc = linesToGeoJSON(
      [
        { id: 'trail', coordinates: [[-117.2, 32.7], [Number.NaN, 0], [-117.1, 32.8], [0, 95]], color: '#e53935', width: 3, dashed: true },
        { id: 'plain', coordinates: [[0, 0], [1, 1]] },
        { id: 'short', coordinates: [[0, 0], [200, 0]] },
      ],
      'DEFAULT',
    )
    expect(fc.features.map((f) => f.properties.id)).toEqual(['trail', 'plain'])
    expect(fc.features[0].geometry.coordinates).toEqual([
      [-117.2, 32.7],
      [-117.1, 32.8],
    ])
    expect(fc.features[0].properties).toEqual({ id: 'trail', color: '#e53935', width: 3, opacity: 0.9, dashed: true })
    expect(fc.features[1].properties).toEqual({ id: 'plain', color: 'DEFAULT', width: 2, opacity: 0.9, dashed: false })
  })

  it('computes bounds of coordinates for fitTo', () => {
    expect(
      coordinateBounds([
        [-117.2, 32.7],
        [-157.9, 21.3],
        [Number.NaN, 0],
      ]),
    ).toEqual([
      [-157.9, 21.3],
      [-117.2, 32.7],
    ])
    expect(coordinateBounds([[10, 20]])).toEqual([
      [10, 20],
      [10, 20],
    ])
    expect(coordinateBounds([])).toBeNull()
  })
})

describe('MapView tiles', () => {
  it('draws the offline basemap without tiles', () => {
    const { map } = mount()
    expect(map.sources.has('basemap')).toBe(false)
    expect(map.layout.get('land')).toBeUndefined()
  })

  it('draws the tiles above the ocean and hides the land and borders', () => {
    const { map } = mount({ url: 'https://tiles.example/{z}/{x}/{y}.png', attribution: '© Example' })
    expect(map.sources.get('basemap')).toMatchObject({ type: 'raster', tiles: ['https://tiles.example/{z}/{x}/{y}.png'], tileSize: 256 })
    expect(map.layers.indexOf('basemap')).toBe(map.layers.indexOf('land') - 1)
    expect(map.layers.indexOf('basemap')).toBeGreaterThan(map.layers.indexOf('background'))
    expect(map.layout.get('land')).toBe('none')
    expect(map.layout.get('borders')).toBe('none')
    expect(map.controls).toHaveLength(1)
  })

  it('goes back to the offline basemap when the tiles are removed', () => {
    const { map, render } = mount({ url: 'https://tiles.example/{z}/{x}/{y}.png' })
    expect(map.controls).toHaveLength(0)
    render({ url: '  ' })
    expect(map.sources.has('basemap')).toBe(false)
    expect(map.layers).not.toContain('basemap')
    expect(map.layout.get('land')).toBe('visible')
    expect(map.layout.get('borders')).toBe('visible')
  })
})
