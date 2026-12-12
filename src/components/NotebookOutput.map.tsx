import { useMemo, type CSSProperties } from 'react'
import type { StyleSpecification } from 'maplibre-gl'
import { MapView, type MapTiles } from './MapView.js'
import { GEOJSON_MIME, count, geojsonToMap, mapCoordinates, totalOf } from './NotebookOutput.helpers.js'

const captionStyle: CSSProperties = { fontSize: 11, color: 'var(--color-text-secondary)', padding: '4px 12px 8px' }

/** GeoJSON features on a `MapView`, fitted to them, with how many of the total it shows. */
export function NotebookMap({
  geojson,
  metadata,
  outlines,
  tiles,
  basemap,
}: {
  geojson: GeoJSON.FeatureCollection
  metadata: Record<string, unknown>
  outlines?: GeoJSON.FeatureCollection | string
  tiles?: MapTiles
  basemap?: StyleSpecification
}) {
  const layers = useMemo(() => geojsonToMap(geojson), [geojson])
  const fitTo = useMemo(() => ({ coordinates: mapCoordinates(layers), key: 1, maxZoom: 9, padding: 24 }), [layers])
  const shown = geojson.features.length
  const total = totalOf(metadata, GEOJSON_MIME, 'total_features') ?? shown
  const caption =
    total > shown ? `Showing ${count(shown)} of ${count(total)} features` : `${count(total)} ${total === 1 ? 'feature' : 'features'} (all shown)`
  return (
    <>
      <div style={{ padding: 8 }}>
        <MapView
          points={layers.points}
          lines={layers.lines}
          areas={layers.areas}
          fitTo={fitTo}
          outlines={outlines}
          tiles={tiles}
          basemap={basemap}
          height={300}
          aria-label="Map output"
        />
      </div>
      <div style={captionStyle}>{caption}</div>
    </>
  )
}
