import { useState, type CSSProperties } from 'react'
import DOMPurify from 'dompurify'
import type { StyleSpecification } from 'maplibre-gl'
import { DataTable } from './DataTable.js'
import { KeyValueTree } from './KeyValueTree.js'
import { jsonToKeyValueNodes } from './KeyValueTree.helpers.js'
import { MDText } from './MDText.js'
import type { MapTiles } from './MapView.js'
import { NotebookMap } from './NotebookOutput.map.js'
import { VegaLiteChart } from './NotebookOutput.vega.js'
import {
  TABLE_MIME,
  cellText,
  count,
  pickRepresentation,
  tableRows,
  totalOf,
  type NotebookOutputData,
} from './NotebookOutput.helpers.js'

/**
 * NotebookOutput — one notebook cell output, as Jupyter shows it (stareSDK, operator-approved
 * 2026-12-12, OpenStare FORGE #880). Import it from the `staresdk/notebook-output` subpath: its
 * chart and map libraries (`vega`, `vega-lite`, `vega-embed`, `vega-interpreter`, `maplibre-gl`)
 * and `dompurify` are optional peer dependencies, and the chart library loads only when a chart
 * is shown. The consumer sets up MapLibre once as for `MapView`.
 *
 * A stream is text (stderr in the destructive colour), an error its name, message and traceback.
 * A display or result shows the richest representation in its MIME bundle
 * (`pickRepresentation`): a Vega-Lite chart (Altair), GeoJSON on a `MapView` with its table
 * under it when the bundle has one, a Table Schema table in a `DataTable`, a PNG, JPEG or SVG
 * image (SVG as an image, so it runs no script), HTML (sanitized: no script, no inline style),
 * Markdown (`MDText`), JSON (`KeyValueTree`), else plain text. A table or map says how much of
 * the data it shows: its output's metadata gives the total (`total_rows`, `total_features`
 * under the MIME type). Charts run under a strict content-security policy: Vega's expressions
 * are interpreted, never compiled.
 *
 * `outlines`, `tiles` and `basemap` are the map's basemap, as for `MapView`.
 */
export interface NotebookOutputProps {
  output: NotebookOutputData
  outlines?: GeoJSON.FeatureCollection | string
  tiles?: MapTiles
  basemap?: StyleSpecification
}

const pre: CSSProperties = {
  margin: 0,
  padding: '6px 12px',
  fontFamily: 'var(--font-mono)',
  fontSize: 12,
  lineHeight: 1.5,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-all',
}
const block: CSSProperties = { borderBottom: '1px solid var(--color-glass-border)', background: 'var(--surface-layer-2)' }
const captionStyle: CSSProperties = { fontSize: 11, color: 'var(--color-text-secondary)', padding: '4px 12px 8px' }

export function NotebookOutput({ output, outlines, tiles, basemap }: NotebookOutputProps) {
  switch (output.output_type) {
    case 'stream':
      return (
        <pre style={{ ...pre, ...block, color: output.name === 'stderr' ? 'var(--color-destructive)' : 'var(--color-text-primary)' }}>
          {output.text}
        </pre>
      )
    case 'error':
      return <ErrorOutput ename={output.ename} evalue={output.evalue} traceback={output.traceback} />
    default:
      return (
        <div style={block} data-output-type={output.output_type}>
          <Bundle data={output.data} metadata={output.metadata} outlines={outlines} tiles={tiles} basemap={basemap} />
        </div>
      )
  }
}

function ErrorOutput({ ename, evalue, traceback }: { ename: string; evalue: string; traceback: string[] }) {
  return (
    <div style={{ ...block, padding: '6px 12px', background: 'color-mix(in srgb, var(--color-destructive) 6%, transparent)' }}>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600, color: 'var(--color-destructive)', marginBottom: 4 }}>
        {ename}: {evalue}
      </div>
      <pre style={{ ...pre, padding: 0, fontSize: 11, color: 'color-mix(in srgb, var(--color-destructive) 75%, transparent)' }}>
        {traceback.join('\n')}
      </pre>
    </div>
  )
}

interface BundleProps {
  data: Record<string, unknown>
  metadata: Record<string, unknown>
  outlines?: GeoJSON.FeatureCollection | string
  tiles?: MapTiles
  basemap?: StyleSpecification
}

function Bundle({ data, metadata, outlines, tiles, basemap }: BundleProps) {
  const shown = pickRepresentation(data)
  switch (shown.kind) {
    case 'vega-lite':
      return <VegaLiteChart spec={shown.spec} />
    case 'map':
      return (
        <>
          <NotebookMap geojson={shown.geojson} metadata={metadata} outlines={outlines} tiles={tiles} basemap={basemap} />
          {shown.table && <Table table={shown.table} total={totalOf(metadata, TABLE_MIME, 'total_rows')} />}
        </>
      )
    case 'table':
      return <Table table={shown.table} total={totalOf(metadata, TABLE_MIME, 'total_rows')} />
    case 'image':
      return (
        <div style={{ padding: 8, textAlign: 'center' }}>
          <img src={shown.src} alt="Cell output" style={{ maxWidth: '100%', height: 'auto', display: 'inline-block' }} />
        </div>
      )
    case 'html':
      return <SafeHtml html={shown.html} />
    case 'markdown':
      return (
        <div style={{ padding: '6px 12px' }}>
          <MDText markdown={shown.markdown} variant="tool" />
        </div>
      )
    case 'json':
      return <JsonTree value={shown.value} />
    case 'text':
      return <pre className="result" style={{ ...pre, color: 'var(--color-accent)', background: 'var(--brand-subtle)' }}>{shown.text}</pre>
    case 'none':
      return null
  }
}

type Row = Record<string, unknown> & { __row: number }

function Table({ table, total }: { table: Record<string, unknown>; total: number | null }) {
  const { columns, rows } = tableRows(table)
  const keyed: Row[] = rows.map((r, i) => ({ ...r, __row: i }))
  const all = total ?? rows.length
  const shown = all > rows.length ? `Showing ${count(rows.length)} of ${count(all)} rows` : `${count(all)} ${all === 1 ? 'row' : 'rows'}`
  return (
    <>
      <div style={{ padding: 8 }}>
        <DataTable
          columns={columns.map((c) => ({ key: c, header: c, mono: true, render: (r: Row) => cellText(r[c]) }))}
          rows={keyed}
          rowKey={(r) => String(r.__row)}
          maxHeight={320}
          empty="No rows"
          aria-label="Table output"
        />
      </div>
      <div style={captionStyle}>
        {shown}, {count(columns.length)} {columns.length === 1 ? 'column' : 'columns'}
      </div>
    </>
  )
}

/** HTML with no script, no inline style and no embedded frames or forms. */
function SafeHtml({ html }: { html: string }) {
  const clean = DOMPurify.sanitize(html, {
    FORBID_TAGS: ['style', 'form', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['style'],
  })
  return <div className="ui-notebook-output__html" dangerouslySetInnerHTML={{ __html: clean }} />
}

function JsonTree({ value }: { value: unknown }) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })
  return (
    <div style={{ padding: '6px 12px' }}>
      <KeyValueTree nodes={jsonToKeyValueNodes(value)} aria-label="JSON output" expandedIds={expanded} onToggle={(node) => toggle(node.id)} />
    </div>
  )
}
