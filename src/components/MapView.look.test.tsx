/**
 * MapView under each look and theme (#66), against a fake MapLibre map that records every layer's
 * paint and layout. `standard` must paint exactly what it painted before #66; a look paints its
 * `appMap` colours with glowing borders and selection ring. React 19 createRoot + act (project
 * convention — no @testing-library/react).
 */
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import type { StyleSpecification } from 'maplibre-gl'
import { MAP_GLOW, themeFor, type LookName, type ThemeName } from '../styles/chromeTheme.js'
import { ThemeCtx } from '../theme/useTheme.js'

const maps: FakeMap[] = []

class FakeMap {
  layers: string[] = []
  paint = new Map<string, Record<string, unknown>>()
  layout = new Map<string, Record<string, unknown>>()
  data = new Map<string, unknown>()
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
  addSource(id: string) {
    this.data.set(id, null)
  }
  getSource(id: string) {
    return { setData: (d: unknown) => { this.data.set(id, d); return Promise.resolve(this) } }
  }
  removeSource() {}
  addLayer(spec: { id: string; paint?: Record<string, unknown>; layout?: Record<string, unknown> }, before?: string) {
    const i = before ? this.layers.indexOf(before) : -1
    if (i >= 0) this.layers.splice(i, 0, spec.id)
    else this.layers.push(spec.id)
    this.paint.set(spec.id, { ...spec.paint })
    this.layout.set(spec.id, { ...spec.layout })
  }
  removeLayer(id: string) {
    this.layers = this.layers.filter((l) => l !== id)
  }
  setPaintProperty(layer: string, prop: string, value: unknown) {
    this.paint.get(layer)![prop] = value
  }
  setLayoutProperty(layer: string, prop: string, value: unknown) {
    this.layout.get(layer)![prop] = value
  }
  addControl() {}
  removeControl() {}
  getCanvas() {
    return { style: {} }
  }
  fitBounds() {}
  remove() {}
}

vi.mock('maplibre-gl', () => ({
  Map: FakeMap,
  Popup: class {
    remove() {}
  },
  AttributionControl: class {},
}))

const { MapView } = await import('./MapView.js')

let cleanup: (() => void) | null = null
afterEach(() => {
  cleanup?.()
  cleanup = null
  maps.length = 0
})

type Props = { look: LookName; theme: ThemeName; tiles?: string; basemap?: StyleSpecification }

function mount(initial: Props) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const render = ({ look, theme, tiles, basemap }: Props) =>
    act(() => {
      root.render(
        <ThemeCtx.Provider value={{ theme, look, setTheme() {}, commitTheme() {}, setLook() {}, commitLook() {} }}>
          <MapView
            aria-label="Map"
            points={[
              { id: 'a', latitude: 1, longitude: 2, color: 'tomato' },
              { id: 'b', latitude: 3, longitude: 4 },
            ]}
            selectedId="a"
            tiles={tiles ? { url: tiles } : undefined}
            basemap={basemap}
          />
        </ThemeCtx.Provider>,
      )
    })
  render(initial)
  act(() => maps[0].fire())
  cleanup = () => {
    act(() => root.unmount())
    container.remove()
  }
  return { map: maps[0], render }
}

describe('MapView looks (#66)', () => {
  it.each(['dark', 'light'] as const)('standard/%s paints exactly what MapView painted before #66', (theme) => {
    const { map } = mount({ look: 'standard', theme })
    const t = themeFor(theme, 'standard')
    const o = t.offlineBasemap
    expect(map.paint.get('background')!['background-color']).toBe(o.ocean)
    expect(map.paint.get('land')).toMatchObject({ 'fill-color': o.landFill, 'fill-opacity': o.landFillOpacity })
    expect(map.paint.get('borders')).toMatchObject({ 'line-color': o.countryBorder, 'line-width': 0.6 })
    expect(map.paint.get('points')!['circle-stroke-color']).toEqual(['case', ['get', 'selected'], t.colorTextPrimary, o.ocean])
    // No glow is drawn: both glow layers stay hidden.
    expect(map.layout.get('borders-glow')!.visibility).toBe('none')
    expect(map.layout.get('selection-glow')!.visibility).toBe('none')
  })

  it.each([
    ['vaporwave', 'dark'],
    ['vaporwave', 'light'],
    ['vice', 'dark'],
    ['vice', 'light'],
  ] as const)('%s/%s paints its appMap colours, glowing borders and selection ring', (look, theme) => {
    const { map } = mount({ look, theme })
    const t = themeFor(theme, look)
    const a = t.appMap
    const glow = MAP_GLOW[t.mapGlow]
    expect(t.mapGlow).toBe(theme === 'dark' ? 'full' : 'halo')
    expect(map.paint.get('background')!['background-color']).toBe(a.water)
    expect(map.paint.get('land')).toMatchObject({ 'fill-color': a.land, 'fill-opacity': a.landOpacity })
    expect(map.paint.get('borders')).toMatchObject({ 'line-color': a.border, 'line-width': 1 })
    expect(map.paint.get('borders-glow')).toMatchObject({ 'line-color': a.border, 'line-width': glow.width, 'line-blur': glow.blur, 'line-opacity': glow.opacity })
    expect(map.layout.get('borders-glow')!.visibility).toBe('visible')
    expect(map.paint.get('points')!['circle-stroke-color']).toEqual(['case', ['get', 'selected'], a.selectionRing, a.water])
    expect(map.paint.get('selection-glow')).toMatchObject({ 'circle-color': a.selectionRing, 'circle-opacity': glow.opacity })
    expect(map.layout.get('selection-glow')!.visibility).toBe('visible')
    // The glows draw beneath what they glow round.
    expect(map.layers.indexOf('borders-glow')).toBe(map.layers.indexOf('borders') - 1)
    expect(map.layers.indexOf('selection-glow')).toBe(map.layers.indexOf('points') - 1)
  })

  it('follows a change of look and theme while mounted, and back to standard', () => {
    const { map, render } = mount({ look: 'standard', theme: 'dark' })
    render({ look: 'vice', theme: 'dark' })
    expect(map.paint.get('borders')!['line-color']).toBe(themeFor('dark', 'vice').appMap.border)
    expect(map.layout.get('borders-glow')!.visibility).toBe('visible')
    render({ look: 'standard', theme: 'light' })
    expect(map.paint.get('borders')).toMatchObject({ 'line-color': themeFor('light').offlineBasemap.countryBorder, 'line-width': 0.6 })
    expect(map.layout.get('borders-glow')!.visibility).toBe('none')
  })

  it('keeps the caller’s point colours in every look (data colours never change)', () => {
    const { map, render } = mount({ look: 'standard', theme: 'dark' })
    const colours = () => (map.data.get('points') as GeoJSON.FeatureCollection).features.map((f) => f.properties!.color)
    expect(colours()[0]).toBe('tomato')
    render({ look: 'vice', theme: 'light' })
    expect(colours()[0]).toBe('tomato')
  })

  it('with tiles, the border glow is hidden along with the borders; the selection still follows the look', () => {
    const { map, render } = mount({ look: 'vice', theme: 'dark', tiles: 'https://tiles.example/{z}/{x}/{y}.png' })
    expect(map.layout.get('borders')!.visibility).toBe('none')
    expect(map.layout.get('borders-glow')!.visibility).toBe('none')
    expect(map.layout.get('selection-glow')!.visibility).toBe('visible')
    render({ look: 'vice', theme: 'dark' })
    expect(map.layout.get('borders')!.visibility).toBe('visible')
    expect(map.layout.get('borders-glow')!.visibility).toBe('visible')
  })

  it('with the app’s own basemap, only the data layers and selection follow the look', () => {
    const { map } = mount({ look: 'vaporwave', theme: 'dark', basemap: { version: 8, sources: {}, layers: [] } })
    expect(map.layers).not.toContain('background')
    expect(map.layers).not.toContain('borders-glow')
    expect(map.paint.get('selection-glow')!['circle-color']).toBe(themeFor('dark', 'vaporwave').appMap.selectionRing)
  })
})
