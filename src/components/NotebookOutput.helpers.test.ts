import { describe, it, expect } from 'vitest'
import { cellText, geojsonToMap, mapCoordinates, pickRepresentation, tableRows, totalOf } from './NotebookOutput.helpers.js'

const table = { schema: { fields: [{ name: 'port' }, { name: 'calls' }] }, data: [{ port: 'Rotterdam', calls: 412 }] }
const fc = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', id: 'a', geometry: { type: 'Point', coordinates: [4.05, 51.95] }, properties: {} },
    { type: 'Feature', geometry: { type: 'MultiLineString', coordinates: [[[0, 0], [1, 1]], [[2, 2], [3, 3]]] }, properties: {} },
    { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }, properties: {} },
    { type: 'Feature', geometry: null, properties: {} },
  ],
}

describe('pickRepresentation', () => {
  it('picks the richest representation in the bundle', () => {
    const spec = { mark: 'bar' }
    expect(pickRepresentation({ 'application/vnd.vegalite.v5+json': spec, 'text/plain': 'chart' })).toEqual({ kind: 'vega-lite', spec })
    expect(pickRepresentation({ 'application/vnd.vegalite.v6.json': spec })).toEqual({ kind: 'vega-lite', spec })
    expect(pickRepresentation({ 'application/geo+json': fc, 'application/vnd.dataresource+json': table })).toMatchObject({ kind: 'map', table })
    expect(pickRepresentation({ 'application/vnd.dataresource+json': table, 'text/html': '<table/>' })).toEqual({ kind: 'table', table })
    expect(pickRepresentation({ 'image/png': 'iVBO\n', 'text/plain': '<Figure>' })).toEqual({ kind: 'image', src: 'data:image/png;base64,iVBO' })
    expect(pickRepresentation({ 'image/svg+xml': '<svg/>' })).toEqual({ kind: 'image', src: 'data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E' })
    expect(pickRepresentation({ 'text/html': '<b>x</b>', 'text/plain': 'x' })).toEqual({ kind: 'html', html: '<b>x</b>' })
    expect(pickRepresentation({ 'text/markdown': '# Hi' })).toEqual({ kind: 'markdown', markdown: '# Hi' })
    expect(pickRepresentation({ 'application/json': { a: 1 } })).toEqual({ kind: 'json', value: { a: 1 } })
    expect(pickRepresentation({ 'text/plain': '42' })).toEqual({ kind: 'text', text: '42' })
    expect(pickRepresentation({})).toEqual({ kind: 'none' })
  })

  it('shows plain text for a bundle whose HTML only loads a script renderer', () => {
    const plotly = { 'application/vnd.plotly.v1+json': {}, 'text/html': '<script>Plotly</script>', 'text/plain': 'Figure({...})' }
    expect(pickRepresentation(plotly)).toEqual({ kind: 'text', text: 'Figure({...})' })
  })
})

describe('tables and maps', () => {
  it('reads a Table Schema table, falling back to the first row\'s keys', () => {
    expect(tableRows(table)).toEqual({ columns: ['port', 'calls'], rows: table.data })
    expect(tableRows({ data: [{ x: 1 }] })).toEqual({ columns: ['x'], rows: [{ x: 1 }] })
    expect(tableRows({})).toEqual({ columns: [], rows: [] })
    expect([cellText(null), cellText({ a: 1 }), cellText(3)]).toEqual(['', '{"a":1}', '3'])
  })

  it('splits GeoJSON into points, lines and areas, and fits to all of them', () => {
    const map = geojsonToMap(fc as GeoJSON.FeatureCollection)
    expect(map.points).toEqual([{ id: 'a', longitude: 4.05, latitude: 51.95 }])
    expect(map.lines.map((l) => l.id)).toEqual(['1.0', '1.1'])
    expect(map.areas).toEqual([{ id: '2', rings: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }])
    expect(mapCoordinates(map)).toHaveLength(1 + 4 + 4)
  })

  it('reads the total the output\'s metadata gives', () => {
    const metadata = { 'application/vnd.dataresource+json': { total_rows: 12345 } }
    expect(totalOf(metadata, 'application/vnd.dataresource+json', 'total_rows')).toBe(12345)
    expect(totalOf(metadata, 'application/geo+json', 'total_features')).toBeNull()
  })
})
