import type { MapArea, MapLine, MapPoint } from './MapView.js'

/**
 * A notebook cell output in nbformat 4's own shape
 * (https://nbformat.readthedocs.io/en/latest/format_description.html#code-cell-outputs), with
 * multiline text as one string. `data` is a MIME bundle: each MIME type's representation of the
 * one output (text types are strings, JSON types objects, images base64).
 */
export type NotebookOutputData =
  | { output_type: 'stream'; name: 'stdout' | 'stderr'; text: string }
  | { output_type: 'display_data'; data: Record<string, unknown>; metadata: Record<string, unknown> }
  | { output_type: 'execute_result'; execution_count: number | null; data: Record<string, unknown>; metadata: Record<string, unknown> }
  | { output_type: 'error'; ename: string; evalue: string; traceback: string[] }

/** Vega-Lite MIME types, newest first. Altair 6 names v6 `.v6.json`; earlier versions use `+json`. */
export const VEGA_LITE_MIMES = ['application/vnd.vegalite.v6.json', 'application/vnd.vegalite.v6+json', 'application/vnd.vegalite.v5+json', 'application/vnd.vegalite.v4+json']
export const GEOJSON_MIME = 'application/geo+json'
export const TABLE_MIME = 'application/vnd.dataresource+json'

/**
 * Bundles whose HTML only loads a script-driven renderer OpenStare's content policy refuses
 * (Plotly, Jupyter widgets, Bokeh): their HTML would sanitize to nothing, so they show their
 * plain text instead.
 */
const SCRIPT_ONLY_MIMES = [
  'application/vnd.plotly.v1+json',
  'application/vnd.jupyter.widget-view+json',
  'application/vnd.bokehjs_exec.v0+json',
]

/** What a display shows, richest first. A GeoJSON bundle that also carries a table shows both. */
export type Representation =
  | { kind: 'vega-lite'; spec: Record<string, unknown> }
  | { kind: 'map'; geojson: GeoJSON.FeatureCollection; table: Record<string, unknown> | null }
  | { kind: 'table'; table: Record<string, unknown> }
  | { kind: 'image'; src: string }
  | { kind: 'html'; html: string }
  | { kind: 'markdown'; markdown: string }
  | { kind: 'json'; value: unknown }
  | { kind: 'text'; text: string }
  | { kind: 'none' }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)

/** The representation a display bundle is shown as. */
export function pickRepresentation(data: Record<string, unknown>): Representation {
  const vega = VEGA_LITE_MIMES.map((m) => data[m]).find(isObject)
  if (vega) return { kind: 'vega-lite', spec: vega }
  const table = isObject(data[TABLE_MIME]) ? data[TABLE_MIME] : null
  const geo = data[GEOJSON_MIME]
  if (isObject(geo) && geo.type === 'FeatureCollection') return { kind: 'map', geojson: geo as unknown as GeoJSON.FeatureCollection, table }
  if (table) return { kind: 'table', table }
  for (const mime of ['image/png', 'image/jpeg']) {
    const b64 = str(data[mime])
    if (b64) return { kind: 'image', src: `data:${mime};base64,${b64.trim()}` }
  }
  const svg = str(data['image/svg+xml'])
  if (svg) return { kind: 'image', src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` }
  const html = str(data['text/html'])
  if (html && !SCRIPT_ONLY_MIMES.some((m) => m in data)) return { kind: 'html', html }
  const markdown = str(data['text/markdown'])
  if (markdown) return { kind: 'markdown', markdown }
  if ('application/json' in data) return { kind: 'json', value: data['application/json'] }
  const text = str(data['text/plain'])
  return text === null ? { kind: 'none' } : { kind: 'text', text }
}

/** A Table Schema table (`application/vnd.dataresource+json`) as columns and rows. */
export function tableRows(table: Record<string, unknown>): { columns: string[]; rows: Record<string, unknown>[] } {
  const rows = Array.isArray(table.data) ? table.data.filter(isObject) : []
  const schema = isObject(table.schema) ? table.schema : {}
  const fields = Array.isArray(schema.fields) ? schema.fields.filter(isObject) : []
  const named = fields.map((f) => str(f.name)).filter((n): n is string => n !== null)
  const columns = named.length > 0 ? named : Object.keys(rows[0] ?? {})
  return { columns, rows }
}

/** A cell value as table text: objects as JSON, null as empty. */
export function cellText(value: unknown): string {
  if (value === null || value === undefined) return ''
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

/** The map layers of a GeoJSON FeatureCollection: points, lines and areas, multi-parts split. */
export function geojsonToMap(fc: GeoJSON.FeatureCollection): { points: MapPoint[]; lines: MapLine[]; areas: MapArea[] } {
  const out = { points: [] as MapPoint[], lines: [] as MapLine[], areas: [] as MapArea[] }
  fc.features.forEach((f, i) => addGeometry(out, f.geometry, String(f.id ?? i)))
  return out
}

function addGeometry(out: ReturnType<typeof geojsonToMap>, g: GeoJSON.Geometry | null, id: string) {
  if (!g) return
  const pos = (p: GeoJSON.Position) => [p[0], p[1]] as [number, number]
  switch (g.type) {
    case 'Point':
      out.points.push({ id, longitude: g.coordinates[0], latitude: g.coordinates[1] })
      break
    case 'MultiPoint':
      g.coordinates.forEach((p, j) => out.points.push({ id: `${id}.${j}`, longitude: p[0], latitude: p[1] }))
      break
    case 'LineString':
      out.lines.push({ id, coordinates: g.coordinates.map(pos) })
      break
    case 'MultiLineString':
      g.coordinates.forEach((l, j) => out.lines.push({ id: `${id}.${j}`, coordinates: l.map(pos) }))
      break
    case 'Polygon':
      out.areas.push({ id, rings: g.coordinates.map((r) => r.map(pos)) })
      break
    case 'MultiPolygon':
      g.coordinates.forEach((p, j) => out.areas.push({ id: `${id}.${j}`, rings: p.map((r) => r.map(pos)) }))
      break
    case 'GeometryCollection':
      g.geometries.forEach((part, j) => addGeometry(out, part, `${id}.${j}`))
      break
  }
}

/** Every coordinate on the map, for fitting the view to it. */
export function mapCoordinates(map: ReturnType<typeof geojsonToMap>): [number, number][] {
  return [
    ...map.points.map((p) => [p.longitude, p.latitude] as [number, number]),
    ...map.lines.flatMap((l) => l.coordinates),
    ...map.areas.flatMap((a) => a.rings[0] ?? []),
  ]
}

/** A count with thousands separators. */
export const count = (n: number) => n.toLocaleString('en-US')

/** The total a display's metadata gives for one of its MIME types (`total_rows` or `total_features`). */
export function totalOf(metadata: Record<string, unknown>, mime: string, key: 'total_rows' | 'total_features'): number | null {
  const m = metadata[mime]
  const n = isObject(m) ? m[key] : undefined
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}
