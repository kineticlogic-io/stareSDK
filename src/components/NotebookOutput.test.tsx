// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import type { ReactElement } from 'react'
import { describe, it, expect, afterEach, vi } from 'vitest'

// MapLibre needs WebGL and Vega a layout engine, which jsdom lacks: the map is a stub and the
// chart records what it was given.
vi.mock('maplibre-gl', () => ({ Map: class {}, Popup: class {}, AttributionControl: class {} }))
vi.mock('./MapView.js', () => ({
  MapView: (p: { points: unknown[]; areas: unknown[]; basemap?: { name?: string } }) => (
    <div data-testid="map" data-points={p.points.length} data-areas={p.areas.length} data-basemap={p.basemap?.name ?? ''} />
  ),
}))
const embedded: Array<{ spec: unknown; opts: Record<string, unknown> }> = []
vi.mock('vega-embed', () => ({
  default: (_el: HTMLElement, spec: unknown, opts: Record<string, unknown>) => {
    embedded.push({ spec, opts })
    return Promise.resolve({ finalize: () => {} })
  },
}))
vi.mock('vega-interpreter', () => ({ expressionInterpreter: { interpreted: true } }))
const { NotebookOutput } = await import('./NotebookOutput.js')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: Array<() => void> = []
afterEach(() => {
  cleanups.splice(0).forEach((f) => f())
})

async function render(ui: ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => root.render(ui))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
  return container
}

const display = (data: Record<string, unknown>, metadata: Record<string, unknown> = {}) =>
  ({ output_type: 'display_data', data, metadata }) as const

describe('NotebookOutput streams and errors', () => {
  it('shows stream text, stderr in the destructive colour', async () => {
    const c = await render(<NotebookOutput output={{ output_type: 'stream', name: 'stderr', text: 'warn' }} />)
    expect(c.querySelector('pre')!.textContent).toBe('warn')
    expect(c.querySelector('pre')!.style.color).toBe('var(--color-destructive)')
  })

  it('shows an error\'s name, message and traceback', async () => {
    const c = await render(<NotebookOutput output={{ output_type: 'error', ename: 'ValueError', evalue: 'bad', traceback: ['a', 'b'] }} />)
    expect(c.textContent).toContain('ValueError: bad')
    expect(c.querySelector('pre')!.textContent).toBe('a\nb')
  })
})

describe('NotebookOutput displays', () => {
  it('shows a table with how many rows of the total it shows', async () => {
    const table = { schema: { fields: [{ name: 'port' }] }, data: [{ port: 'Rotterdam' }, { port: 'Antwerp' }] }
    const c = await render(<NotebookOutput output={display({ 'application/vnd.dataresource+json': table }, { 'application/vnd.dataresource+json': { total_rows: 12345 } })} />)
    expect(c.textContent).toContain('Rotterdam')
    expect(c.textContent).toContain('Showing 2 of 12,345 rows, 1 column')
  })

  it('shows GeoJSON on a map with its table under it', async () => {
    const fc = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [1, 2] }, properties: {} }] }
    const table = { data: [{ name: 'a' }] }
    const basemap = { version: 8 as const, name: 'app', sources: {}, layers: [] }
    const output = display({ 'application/geo+json': fc, 'application/vnd.dataresource+json': table }, { 'application/geo+json': { total_features: 3 } })
    const c = await render(<NotebookOutput output={output} basemap={basemap} />)
    const map = c.querySelector('[data-testid="map"]')!
    expect(map.getAttribute('data-points')).toBe('1')
    expect(map.getAttribute('data-basemap')).toBe('app')
    expect(c.textContent).toContain('Showing 1 of 3 features')
    expect(c.textContent).toContain('1 row, 1 column')
  })

  it('charts Vega-Lite with interpreted expressions', async () => {
    const spec = { mark: 'bar' }
    const c = await render(<NotebookOutput output={display({ 'application/vnd.vegalite.v5+json': spec })} />)
    await act(async () => { await Promise.resolve() })
    expect(c.querySelector('[data-testid="vega-chart"]')).toBeTruthy()
    expect(embedded.at(-1)).toMatchObject({ spec, opts: { ast: true, actions: false, expr: { interpreted: true } } })
  })

  it('sanitizes HTML: no script, no inline style', async () => {
    const c = await render(<NotebookOutput output={display({ 'text/html': '<p style="color:red">hi<script>alert(1)</script></p>' })} />)
    const html = c.querySelector('.ui-notebook-output__html')!
    expect(html.innerHTML).toBe('<p>hi</p>')
  })

  it('shows plain text when the bundle has nothing richer', async () => {
    const c = await render(<NotebookOutput output={{ output_type: 'execute_result', execution_count: 1, data: { 'text/plain': '42' }, metadata: {} }} />)
    expect(c.querySelector('pre.result')!.textContent).toBe('42')
  })
})
