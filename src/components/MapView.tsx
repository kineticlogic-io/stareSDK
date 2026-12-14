import type { CSSProperties } from 'react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { AttributionControl, type GeoJSONSource, type LineLayerSpecification, Map as MapLibreMap, Popup, type StyleSpecification } from 'maplibre-gl'
import { type ChromeTheme, MAP_GLOW, themeFor } from '../styles/chromeTheme.js'
import { useCrtOptOut } from '../theme/crtOptOut.js'
import { useTheme } from '../theme/useTheme.js'
import { log } from '../lib/log.js'

/**
 * MapView — a compact, self-contained MapLibre GL map for previews and pickers. Import it from the `staresdk/map-view` subpath:
 * `maplibre-gl` is an optional peer dependency, so apps that never show a map do not bundle a
 * WebGL renderer. The consumer also imports `maplibre-gl/dist/maplibre-gl.css` once, and — because
 * MapLibre 5+ resolves its worker relative to its own module, which bundling breaks — hands
 * MapLibre the bundled worker URL once before the first map mounts (Vite: `import url from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'`
 * then `setWorkerUrl(url)`). The SDK cannot do this itself: it is bundler-agnostic.
 *
 * Looks like OpenStare's offline basemap (the airgapped default): the water, land and country
 * borders come from `chromeTheme`'s `appMap` for the active look and theme — a JS render path
 * cannot read CSS custom properties, so per CLAUDE.md it uses the JS theme objects, never
 * `getComputedStyle`. Under `vaporwave` and `vice` (#66) the borders and the selection ring glow
 * (`mapGlow`: full neon in dark, a soft halo in light), the hover label takes the look's glass
 * and glow, and the map opts out of vice's scanlines and flicker (it keeps the grain); under
 * `standard` it renders exactly as before. Country outlines are passed in (`outlines`: a
 * GeoJSON FeatureCollection or its URL), so the SDK does not bundle Natural Earth; with none
 * given, the map is plain water.
 *
 * Points are feature/data colours and therefore theme-invariant (CLAUDE.md): each point may
 * carry its own `color` (e.g. an affiliation colour); the default is `statusInfo`. The selected
 * point gets a ring in the look's `appMap.selectionRing`. Points render as a GPU circle layer, so
 * thousands are cheap. Clicking a point calls `onSelect(id)`; clicking empty map calls
 * `onSelect(null)`.
 *
 * Lines (`lines`) are polylines drawn under the points — a track's history, a route, a boundary.
 * Like points, their colours are data colours (theme-invariant; default `statusInfo`); each line
 * may set its width, opacity and a dashed stroke. Coordinates are `[lon, lat]`, oldest first for a
 * trail; invalid pairs are dropped and a line with fewer than two valid pairs is not drawn. Lines
 * are not clickable: clicks still go to the points above them.
 *
 * Areas (`areas`) are polygons drawn under the lines: a fill and an outline in a data colour
 * (theme-invariant; default `statusInfo`). Each is its outer ring then any holes, `[lon, lat]`;
 * invalid pairs are dropped and a ring left with fewer than four is not drawn. Areas are not
 * clickable.
 *
 * `fitKey`: whenever it changes (and on first data), the view fits all points. Keep it stable
 * while data merely updates so the map does not jump under the user.
 *
 * `tiles`: a raster basemap in place of the outlines — an XYZ URL template such as
 * `https://tiles.example/{z}/{x}/{y}.png` (`{z}`, `{x}`, `{y}`; `{s}` is not expanded). With it,
 * the land fill and country borders are hidden and the tiles draw over the water colour; without
 * it (or with an empty `url`), the map is the offline basemap above. It can change while mounted.
 * Its `attribution`, when set, shows in a compact attribution control.
 *
 * `basemap`: the app's own MapLibre style (its offline vector basemap, say), read once at
 * mount. The data layers draw over it, and `outlines`, `tiles` and the theme's basemap colours
 * then have no effect: the map surface is the app's. With `tiles` or `basemap`, only the data
 * layers and the selection follow the look.
 *
 * `fitTo`: the parent moving the camera — whenever its `key` changes, the view eases to the
 * extent of its `coordinates` (a single coordinate centres on it at `maxZoom`). Same idiom as
 * `fitKey`: bump the key for each request (e.g. a "zoom to" button's click counter); data
 * changes under an unchanged key never move the map.
 */

export interface MapPoint {
  id: string
  latitude: number
  longitude: number
  /** CSS colour for this point (a data colour; theme-invariant). */
  color?: string
  /** Shown on hover. */
  label?: string
}

export interface MapLine {
  id: string
  /** `[longitude, latitude]` pairs, in drawing order. */
  coordinates: [number, number][]
  /** CSS colour for this line (a data colour; theme-invariant). */
  color?: string
  /** Stroke width in pixels (default 2). */
  width?: number
  /** Stroke opacity, 0–1 (default 0.9). */
  opacity?: number
  dashed?: boolean
}

export interface MapArea {
  id: string
  /** The outer ring, then any holes: closed `[longitude, latitude]` rings. */
  rings: [number, number][][]
  /** CSS colour for this area (a data colour; theme-invariant). */
  color?: string
  /** Fill opacity, 0–1 (default 0.25); the outline is drawn solid. */
  fillOpacity?: number
}

/** A camera request: fit these coordinates whenever `key` changes. */
export interface MapFitTo {
  /** `[longitude, latitude]` pairs to fit. */
  coordinates: [number, number][]
  /** Change to fit again. */
  key: string | number
  /** Pixels kept clear around the extent (default 32). */
  padding?: number
  /** The closest the fit zooms in, e.g. for a single coordinate (default 12). */
  maxZoom?: number
}

/** A raster basemap: an XYZ tile URL template. */
export interface MapTiles {
  /** `{z}`, `{x}` and `{y}` are replaced, e.g. `https://tiles.example/{z}/{x}/{y}.png`. */
  url: string
  /** Credit the tile provider requires, shown on the map. */
  attribution?: string
  /** Tile size in pixels (default 256). */
  tileSize?: number
  /** The highest zoom the server has tiles for (default 19); the map overzooms past it. */
  maxZoom?: number
}

export interface MapViewProps {
  points: MapPoint[]
  /** Polylines drawn under the points. */
  lines?: MapLine[]
  /** Polygons drawn under the lines. */
  areas?: MapArea[]
  selectedId?: string | null
  onSelect?: (id: string | null) => void
  /** Country outlines: a GeoJSON FeatureCollection or a URL to one. */
  outlines?: GeoJSON.FeatureCollection | string
  /** A raster basemap drawn instead of the outlines. */
  tiles?: MapTiles
  /** The app's own basemap style, in place of the built-in one; read once at mount. */
  basemap?: StyleSpecification
  /** Change to re-fit the view to the points. */
  fitKey?: string | number
  /** Fit the view to given coordinates whenever its `key` changes. */
  fitTo?: MapFitTo
  height?: number | string
  'aria-label': string
  style?: CSSProperties
}

type PointProps = { id: string; color: string; label: string; selected: boolean }

/** Points as GeoJSON, skipping invalid coordinates. Exported for tests. */
export function pointsToGeoJSON(
  points: MapPoint[],
  selectedId: string | null | undefined,
  defaultColor: string,
): GeoJSON.FeatureCollection<GeoJSON.Point, PointProps> {
  return {
    type: 'FeatureCollection',
    features: points
      .filter(
        (p) =>
          Number.isFinite(p.latitude) &&
          Number.isFinite(p.longitude) &&
          Math.abs(p.latitude) <= 90 &&
          Math.abs(p.longitude) <= 180,
      )
      .map((p) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [p.longitude, p.latitude] },
        properties: {
          id: p.id,
          color: p.color ?? defaultColor,
          label: p.label ?? p.id,
          selected: p.id === selectedId,
        },
      })),
  }
}

/** Bounds of the points as [[w, s], [e, n]], or null. Exported for tests. */
export function pointBounds(points: MapPoint[]): [[number, number], [number, number]] | null {
  const ok = points.filter((p) => Number.isFinite(p.latitude) && Number.isFinite(p.longitude))
  if (ok.length === 0) return null
  let [w, s, e, n] = [180, 90, -180, -90]
  for (const p of ok) {
    w = Math.min(w, p.longitude)
    e = Math.max(e, p.longitude)
    s = Math.min(s, p.latitude)
    n = Math.max(n, p.latitude)
  }
  return [
    [w, s],
    [e, n],
  ]
}

type LineProps = { id: string; color: string; width: number; opacity: number; dashed: boolean }

const validCoord = ([lon, lat]: [number, number]) =>
  Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180

/** Lines as GeoJSON, dropping invalid coordinates and lines left with fewer than two. Exported for tests. */
export function linesToGeoJSON(lines: MapLine[], defaultColor: string): GeoJSON.FeatureCollection<GeoJSON.LineString, LineProps> {
  const features: GeoJSON.Feature<GeoJSON.LineString, LineProps>[] = []
  for (const l of lines) {
    const coordinates = l.coordinates.filter(validCoord)
    if (coordinates.length < 2) continue
    features.push({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates },
      properties: {
        id: l.id,
        color: l.color ?? defaultColor,
        width: l.width ?? 2,
        opacity: l.opacity ?? 0.9,
        dashed: l.dashed ?? false,
      },
    })
  }
  return { type: 'FeatureCollection', features }
}

type AreaProps = { id: string; color: string; fillOpacity: number }

/** Areas as GeoJSON, dropping invalid coordinates and rings left too short; an area whose outer
 *  ring goes is dropped. Exported for tests. */
export function areasToGeoJSON(areas: MapArea[], defaultColor: string): GeoJSON.FeatureCollection<GeoJSON.Polygon, AreaProps> {
  const features: GeoJSON.Feature<GeoJSON.Polygon, AreaProps>[] = []
  for (const a of areas) {
    const rings = a.rings.map((r) => r.filter(validCoord))
    if (rings.length === 0 || rings[0].length < 4) continue
    features.push({
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates: rings.filter((r) => r.length >= 4) },
      properties: { id: a.id, color: a.color ?? defaultColor, fillOpacity: a.fillOpacity ?? 0.25 },
    })
  }
  return { type: 'FeatureCollection', features }
}

/** Bounds of `[lon, lat]` coordinates as [[w, s], [e, n]], or null. Exported for tests. */
export function coordinateBounds(coordinates: [number, number][]): [[number, number], [number, number]] | null {
  return pointBounds(
    coordinates.filter(validCoord).map(([longitude, latitude], i) => ({ id: String(i), latitude, longitude })),
  )
}

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

/** The built-in basemap: the water, and the land and (glowing) borders of `outlines`. Its colours
 *  are set by `paintBasemap`. */
function addBuiltInBasemap(m: MapLibreMap) {
  m.addSource('outlines', { type: 'geojson', data: EMPTY })
  m.addLayer({ id: 'background', type: 'background' })
  m.addLayer({ id: 'land', type: 'fill', source: 'outlines' })
  // The glow is a wide blurred stroke under the crisp one, hidden when the look has none.
  m.addLayer({ id: 'borders-glow', type: 'line', source: 'outlines', layout: { visibility: 'none' } })
  m.addLayer({ id: 'borders', type: 'line', source: 'outlines' })
}

/** The basemap's colours and glow for a look and theme. `standard` (no glow) is the pre-#66 map:
 *  0.6px borders and no glow layer. `tiles` hides the land and borders, glow included. */
function paintBasemap(m: MapLibreMap, palette: ChromeTheme, tiles: boolean) {
  const a = palette.appMap
  const glow = MAP_GLOW[palette.mapGlow]
  m.setPaintProperty('background', 'background-color', a.water)
  m.setPaintProperty('land', 'fill-color', a.land)
  m.setPaintProperty('land', 'fill-opacity', a.landOpacity)
  m.setPaintProperty('borders', 'line-color', a.border)
  m.setPaintProperty('borders', 'line-width', palette.mapGlow === 'none' ? 0.6 : 1)
  m.setPaintProperty('borders-glow', 'line-color', a.border)
  m.setPaintProperty('borders-glow', 'line-width', glow.width)
  m.setPaintProperty('borders-glow', 'line-blur', glow.blur)
  m.setPaintProperty('borders-glow', 'line-opacity', glow.opacity)
  m.setLayoutProperty('borders-glow', 'visibility', palette.mapGlow === 'none' || tiles ? 'none' : 'visible')
}

/** The selection ring (and its glow) and the halo round every other point. */
function paintSelection(m: MapLibreMap, palette: ChromeTheme) {
  const a = palette.appMap
  const glow = MAP_GLOW[palette.mapGlow]
  m.setPaintProperty('points', 'circle-stroke-color', ['case', ['get', 'selected'], a.selectionRing, a.water])
  m.setPaintProperty('selection-glow', 'circle-color', a.selectionRing)
  m.setPaintProperty('selection-glow', 'circle-radius', 5 + glow.width)
  m.setPaintProperty('selection-glow', 'circle-opacity', glow.opacity)
  m.setLayoutProperty('selection-glow', 'visibility', palette.mapGlow === 'none' ? 'none' : 'visible')
}

/** The data: areas, then lines, then points on top. Selection colours are set by `paintSelection`. */
function addDataLayers(m: MapLibreMap) {
  m.addSource('areas', { type: 'geojson', data: EMPTY })
  m.addSource('lines', { type: 'geojson', data: EMPTY })
  m.addSource('points', { type: 'geojson', data: EMPTY })
  m.addLayer({ id: 'areas-fill', type: 'fill', source: 'areas', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['get', 'fillOpacity'] } })
  m.addLayer({ id: 'areas-outline', type: 'line', source: 'areas', paint: { 'line-color': ['get', 'color'], 'line-width': 1.5 } })
  // Solid and dashed strokes are two layers: `line-dasharray` cannot be data-driven.
  const linePaint: LineLayerSpecification['paint'] = {
    'line-color': ['get', 'color'],
    'line-width': ['get', 'width'],
    'line-opacity': ['get', 'opacity'],
  }
  const lineLayout: LineLayerSpecification['layout'] = { 'line-join': 'round', 'line-cap': 'round' }
  m.addLayer({ id: 'lines', type: 'line', source: 'lines', filter: ['!', ['get', 'dashed']], layout: lineLayout, paint: linePaint })
  m.addLayer({
    id: 'lines-dashed',
    type: 'line',
    source: 'lines',
    filter: ['get', 'dashed'],
    layout: { 'line-join': 'round' },
    paint: { ...linePaint, 'line-dasharray': [2, 2] },
  })
  m.addLayer({
    id: 'selection-glow',
    type: 'circle',
    source: 'points',
    filter: ['get', 'selected'],
    layout: { visibility: 'none' },
    paint: { 'circle-blur': 1 },
  })
  m.addLayer({
    id: 'points',
    type: 'circle',
    source: 'points',
    paint: {
      'circle-color': ['get', 'color'],
      'circle-radius': ['case', ['get', 'selected'], 5, 3.5],
      'circle-stroke-width': ['case', ['get', 'selected'], 2, 0.5],
    },
  })
}

type MapRef = RefObject<MapLibreMap | null>

/**
 * Creates the map once, on the basemap given then, with the data layers, the click-to-select
 * handler and the hover popup. The map's own handlers outlive any one render, so they read the
 * latest `onSelect` and palette through refs.
 */
function useMapInstance(host: RefObject<HTMLDivElement | null>, onSelect: MapViewProps['onSelect'], palette: ChromeTheme, basemap: MapViewProps['basemap'], tiles: boolean) {
  const map = useRef<MapLibreMap | null>(null)
  const [ready, setReady] = useState(false)
  const onSelectRef = useRef(onSelect)
  const paintedRef = useRef({ palette, tiles })
  // Synced after commit, before paint and before any event can fire.
  useLayoutEffect(() => {
    onSelectRef.current = onSelect
    paintedRef.current = { palette, tiles }
  })
  const [basemapAtMount] = useState(basemap)
  useEffect(() => {
    if (!host.current) return
    const ownBasemap = basemapAtMount
    const m = new MapLibreMap({
      container: host.current,
      style: ownBasemap ?? { version: 8, sources: {}, layers: [] },
      center: [0, 20],
      zoom: 0.6,
      attributionControl: false,
      renderWorldCopies: false,
      dragRotate: false,
      pitchWithRotate: false,
    })
    m.touchZoomRotate.disableRotation()
    m.on('load', () => {
      // Painted before the first frame, so the map never shows MapLibre's default colours.
      const { palette: p, tiles: t } = paintedRef.current
      if (!ownBasemap) {
        addBuiltInBasemap(m)
        paintBasemap(m, p, t)
      }
      addDataLayers(m)
      paintSelection(m, p)
      setReady(true)
    })
    m.on('click', (e) => {
      const hit = m.queryRenderedFeatures(e.point, { layers: ['points'] })[0]
      onSelectRef.current?.(hit ? String(hit.properties?.id) : null)
    })
    const popup = addHoverPopup(m)
    map.current = m
    return () => {
      popup.remove()
      m.remove()
      map.current = null
    }
  }, [host, basemapAtMount])
  return { map, ready, ownBasemap: basemapAtMount != null }
}

/** The points layer's hover label and pointer cursor. */
function addHoverPopup(m: MapLibreMap): Popup {
  const popup = new Popup({ closeButton: false, closeOnClick: false, offset: 8, className: 'ui-map-view__popup' })
  m.on('mousemove', 'points', (e) => {
    const f = e.features?.[0]
    if (!f) return
    m.getCanvas().style.cursor = 'pointer'
    popup.setLngLat(e.lngLat).setText(String(f.properties?.label ?? '')).addTo(m)
  })
  m.on('mouseleave', 'points', () => {
    m.getCanvas().style.cursor = ''
    popup.remove()
  })
  return popup
}

/** Look and theme: the built-in basemap's colours and glow, and the selection ring. */
function useBasemapTheme(map: MapRef, ready: boolean, ownBasemap: boolean, palette: ChromeTheme, tiles: boolean) {
  useEffect(() => {
    const m = map.current
    if (!m || !ready) return
    if (!ownBasemap) paintBasemap(m, palette, tiles)
    paintSelection(m, palette)
  }, [map, ready, ownBasemap, palette, tiles])
}

/** Basemap tiles: a raster layer just above the water, in place of the land and borders (the border
 *  glow is hidden by `paintBasemap`). */
function useBasemapTiles(map: MapRef, ready: boolean, ownBasemap: boolean, tiles: MapViewProps['tiles']) {
  const tileUrl = tiles?.url.trim() || ''
  const tileAttribution = tiles?.attribution?.trim() || ''
  const tileSize = tiles?.tileSize ?? 256
  const tileMaxZoom = tiles?.maxZoom ?? 19
  useEffect(() => {
    const m = map.current
    if (!m || !ready || !tileUrl || ownBasemap) return
    m.addSource('basemap', { type: 'raster', tiles: [tileUrl], tileSize, maxzoom: tileMaxZoom, attribution: tileAttribution || undefined })
    m.addLayer({ id: 'basemap', type: 'raster', source: 'basemap' }, 'land')
    m.setLayoutProperty('land', 'visibility', 'none')
    m.setLayoutProperty('borders', 'visibility', 'none')
    const credit = tileAttribution ? new AttributionControl({ compact: true }) : null
    if (credit) m.addControl(credit, 'bottom-right')
    return () => {
      // The map may already be gone (unmounted first), so this reads the ref at cleanup time.
      // eslint-disable-next-line react-hooks/exhaustive-deps -- the current map is what the check needs
      if (map.current !== m) return
      if (credit) m.removeControl(credit)
      m.removeLayer('basemap')
      m.removeSource('basemap')
      m.setLayoutProperty('land', 'visibility', 'visible')
      m.setLayoutProperty('borders', 'visibility', 'visible')
    }
  }, [map, ready, ownBasemap, tileUrl, tileAttribution, tileSize, tileMaxZoom])
}

/** Keeps one GeoJSON source's data in step with `data`. */
function useSourceData(map: MapRef, ready: boolean, source: string, data: GeoJSON.GeoJSON | string | null) {
  useEffect(() => {
    const m = map.current
    if (!m || !ready || !data) return
    ;(m.getSource(source) as GeoJSONSource).setData(data).catch((e: unknown) => log.error(`MapView: updating ${source} failed`, e))
  }, [map, ready, source, data])
}

/** Fits the camera to the points once per `fitKey`, and to each `fitTo` request once per key. */
function useCamera(map: MapRef, ready: boolean, points: MapViewProps['points'], fitKey: MapViewProps['fitKey'], fitTo: MapViewProps['fitTo']) {
  const fitted = useRef<string | number | undefined | null>(null)
  const fittedTo = useRef<string | number | null>(null)
  useEffect(() => {
    const m = map.current
    if (!m || !ready) return
    if (fitted.current !== fitKey || fitted.current === null) {
      const bounds = pointBounds(points)
      if (bounds) {
        m.fitBounds(bounds, { padding: 24, maxZoom: 9, duration: 0 })
        fitted.current = fitKey
      }
    }
  }, [map, ready, points, fitKey])
  useEffect(() => {
    const m = map.current
    if (!m || !ready || !fitTo || fittedTo.current === fitTo.key) return
    const bounds = coordinateBounds(fitTo.coordinates)
    if (!bounds) return
    fittedTo.current = fitTo.key
    m.fitBounds(bounds, { padding: fitTo.padding ?? 32, maxZoom: fitTo.maxZoom ?? 12, duration: 600 })
  }, [map, ready, fitTo])
}

export function MapView({
  points,
  selectedId,
  onSelect,
  outlines,
  tiles,
  basemap,
  lines,
  areas,
  fitKey,
  fitTo,
  height = 240,
  'aria-label': ariaLabel,
  style,
}: MapViewProps) {
  const { theme, look } = useTheme()
  const palette = themeFor(theme, look)
  const host = useRef<HTMLDivElement>(null)
  const hasTiles = Boolean(tiles?.url.trim())
  const { map, ready, ownBasemap } = useMapInstance(host, onSelect, palette, basemap, hasTiles)
  // Keep vice's scanlines and flicker off the map; it still gets the grain.
  useCrtOptOut(host)
  useBasemapTheme(map, ready, ownBasemap, palette, hasTiles)
  useBasemapTiles(map, ready, ownBasemap, tiles)

  const info = palette.statusInfo
  const pointData = useMemo(() => pointsToGeoJSON(points, selectedId, info), [points, selectedId, info])
  const lineData = useMemo(() => linesToGeoJSON(lines ?? [], info), [lines, info])
  const areaData = useMemo(() => areasToGeoJSON(areas ?? [], info), [areas, info])
  useSourceData(map, ready, 'outlines', ownBasemap ? null : outlines ?? EMPTY)
  useSourceData(map, ready, 'points', pointData)
  useSourceData(map, ready, 'lines', lineData)
  useSourceData(map, ready, 'areas', areaData)
  useCamera(map, ready, points, fitKey, fitTo)

  return (
    <div
      ref={host}
      role="region"
      aria-label={ariaLabel}
      className="ui-map-view"
      style={{
        height,
        border: '1px solid var(--color-glass-border)',
        borderRadius: 'var(--radius-md)',
        overflow: 'hidden',
        ...style,
      }}
    />
  )
}
