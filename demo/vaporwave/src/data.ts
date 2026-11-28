// PLAZA OPS mock data: an imaginary mall after closing time. Everything here is invented.

export type StoreStatus = 'Open' | 'Restocking' | 'Closed' | 'Fault'

export interface Store {
  id: string
  name: string
  category: string
  floor: 'L1' | 'L2' | 'Atrium'
  status: StoreStatus
  footfall: number
  manager: string
  since: number
  longitude: number
  latitude: number
}

export const STORES: Store[] = [
  { id: 'K-01', name: 'Sunset Records', category: 'Music', floor: 'L1', status: 'Open', footfall: 1284, manager: 'D. Okafor', since: 1994, longitude: -80.2022, latitude: 25.7697 },
  { id: 'K-02', name: 'Palm Court Arcade', category: 'Arcade', floor: 'L2', status: 'Open', footfall: 2210, manager: 'R. Vance', since: 1991, longitude: -80.2011, latitude: 25.7703 },
  { id: 'K-03', name: 'Dolphin Juice Bar', category: 'Food', floor: 'L1', status: 'Restocking', footfall: 412, manager: 'M. Castillo', since: 1997, longitude: -80.2000, latitude: 25.7711 },
  { id: 'K-04', name: 'Neon Fountain', category: 'Landmark', floor: 'Atrium', status: 'Fault', footfall: 96, manager: 'Facilities', since: 1989, longitude: -80.2000, latitude: 25.7700 },
  { id: 'K-05', name: 'Marble Bust Gallery', category: 'Art', floor: 'L2', status: 'Open', footfall: 638, manager: 'H. Lindqvist', since: 1995, longitude: -80.1989, latitude: 25.7703 },
  { id: 'K-06', name: 'Teal Wave Surf Co.', category: 'Apparel', floor: 'L1', status: 'Closed', footfall: 0, manager: 'S. Moreau', since: 1993, longitude: -80.1978, latitude: 25.7697 },
  { id: 'K-07', name: 'Cassette Kiosk', category: 'Music', floor: 'L1', status: 'Open', footfall: 954, manager: 'J. Park', since: 1996, longitude: -80.2037, latitude: 25.7700 },
  { id: 'K-08', name: 'Pastel Cinema 6', category: 'Cinema', floor: 'L2', status: 'Open', footfall: 1876, manager: 'A. Nwosu', since: 1990, longitude: -80.1962, latitude: 25.7700 },
]

export const STATUS_COLOR: Record<StoreStatus, 'success' | 'warning' | 'grey' | 'danger'> = {
  Open: 'success',
  Restocking: 'warning',
  Closed: 'grey',
  Fault: 'danger',
}

type Ring = [number, number][]
const poly = (id: string, ring: Ring): GeoJSON.Feature => ({
  type: 'Feature',
  properties: { id },
  geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] },
})
const rect = (id: string, w: number, s: number, e: number, n: number) => poly(id, [[w, s], [e, s], [e, n], [w, n]])
const octagon = (id: string, cx: number, cy: number, r: number) =>
  poly(id, Array.from({ length: 8 }, (_, i) => {
    const a = (Math.PI / 4) * i + Math.PI / 8
    return [cx + r * Math.cos(a), cy + r * Math.sin(a) * 0.9] as [number, number]
  }))

/** The mall's floor plan, drawn by MapView as its "land": concourse, two anchors, food court. */
export const FLOOR_PLAN: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    rect('concourse', -80.2030, 25.7694, -80.1970, 25.7706),
    rect('west-anchor', -80.2046, 25.7687, -80.2030, 25.7713),
    rect('east-anchor', -80.1970, 25.7687, -80.1954, 25.7713),
    rect('food-court', -80.2008, 25.7706, -80.1992, 25.7716),
    octagon('atrium', -80.2000, 25.7700, 0.0008),
  ],
}

/** The plan's corners, for fitting the map to the building. */
export const FLOOR_BOUNDS: [number, number][] = [[-80.2046, 25.7687], [-80.1954, 25.7716]]

/** The night-security patrol loop and the moving walkway. */
export const PATROL: [number, number][] = [
  [-80.2040, 25.7692], [-80.1960, 25.7692], [-80.1960, 25.7708], [-80.2005, 25.7708], [-80.2005, 25.7714],
  [-80.1995, 25.7714], [-80.1995, 25.7708], [-80.2040, 25.7708], [-80.2040, 25.7692],
]
export const WALKWAY: [number, number][] = [[-80.2028, 25.7700], [-80.2009, 25.7700]]

// ---------------------------------------------------------------- feeds

export const FEED_NODES = [
  { id: 'cctv', label: 'CCTV wall', sublabel: '48 cameras' },
  { id: 'counters', label: 'Door counters', sublabel: 'footfall' },
  { id: 'fountain', label: 'Fountain PLC', sublabel: 'pump fault', tone: 'warning' as const },
  { id: 'arcade', label: 'Arcade cabinets', sublabel: 'coin drops' },
  { id: 'muzak', label: 'Mallsoft stream', sublabel: 'off after close', tone: 'muted' as const },
  { id: 'normalise', label: 'Normalise', sublabel: 'stage' },
  { id: 'fuse', label: 'Night board', sublabel: 'fuse', tone: 'accent' as const },
  { id: 'store', label: 'Ops archive', sublabel: 'sink' },
  { id: 'pager', label: 'Security pager', sublabel: 'failing', tone: 'danger' as const },
].map((n) => ({ ...n, width: 128 }))

export const FEED_EDGES = [
  { id: 'f1', source: 'cctv', target: 'normalise', animated: true },
  { id: 'f2', source: 'counters', target: 'normalise', animated: true },
  { id: 'f3', source: 'fountain', target: 'normalise', animated: true, label: 'lagging' },
  { id: 'f4', source: 'arcade', target: 'normalise', animated: true },
  { id: 'f5', source: 'muzak', target: 'normalise', ended: true },
  { id: 'f6', source: 'normalise', target: 'fuse', animated: true },
  { id: 'f7', source: 'fuse', target: 'store', animated: true },
  { id: 'f8', source: 'fuse', target: 'pager' },
]

// ---------------------------------------------------------------- telemetry

/** 22:00 to 04:00 on an imaginary night, in Unix seconds. */
export const NIGHT_START = Date.UTC(2026, 10, 27, 22) / 1000
export const MINUTES = Array.from({ length: 360 }, (_, i) => NIGHT_START + i * 60)
export const FOOTFALL = {
  atrium: MINUTES.map((_, i) => Math.max(0, Math.round(60 * Math.exp(-i / 70) + 6 + 4 * Math.sin(i / 9)))),
  food: MINUTES.map((_, i) => (i > 200 && i < 214 ? null : Math.max(0, Math.round(34 * Math.exp(-i / 50) + 3 + 3 * Math.cos(i / 7))))),
  arcade: MINUTES.map((_, i) => Math.round(18 + 12 * Math.abs(Math.sin(i / 23)))),
}

/** Coin drops per 10 minutes across the night, for the playback lanes. */
export const LANE_START = NIGHT_START * 1000
export const LANE_END = LANE_START + 6 * 3_600_000
export const COINS = Array.from({ length: 36 }, (_, i) => Math.round(14 + 10 * Math.sin(i / 4) + ((i * 7) % 5)))
export const DOORS = Array.from({ length: 36 }, (_, i) => Math.max(0, Math.round(40 * Math.exp(-i / 8) + ((i * 3) % 4))))
export const ALARMS = [0.6, 1.4, 2.25, 3.9, 4.6, 5.2].map((h) => LANE_START + h * 3_600_000)

/** Ceiling height along the concourse, west to east; the skylight dome over the atrium. */
export const CEILING = Array.from({ length: 61 }, (_, i) => {
  const d = i * 10
  const dome = Math.max(0, 9 * Math.cos(((d - 300) / 90) * (Math.PI / 2)))
  return { distance_m: d, height_m: i >= 18 && i <= 19 ? null : Math.round((7 + (Math.abs(d - 300) < 90 ? dome : 0) + 0.6 * Math.sin(i / 2)) * 10) / 10 }
})

/** Dwell time per visit, in minutes: how long people lingered. */
export const DWELL_BINS = Array.from({ length: 24 }, (_, i) => ({
  from: i * 5,
  to: (i + 1) * 5,
  count: Math.round(180 * Math.exp(-((i - 4) ** 2) / 18) + 40 * Math.exp(-((i - 15) ** 2) / 10) + 6),
}))

// ---------------------------------------------------------------- config

export const CONFIG_JSON = `{
  "mall": "Plaza Vista",
  "close_at": "22:00",
  "night_mode": {
    "music": "mallsoft",
    "fountain": true,
    "neon_brightness": 0.8,
    "patrol_interval_min": 45
  },
  "alerts": ["fountain", "doors", "arcade"]
}`

export const RELEASE_NOTES = `### Night board 2.6

The board now fuses **every** feed before it pages security, so one stuck door no longer wakes
the whole team.

- Fountain PLC faults raise a *warning*, not a page.
- The mallsoft stream ends at close and shows as an ended feed.
- Arcade coin drops are counted in ten-minute buckets.

\`\`\`mermaid
flowchart LR
  Doors --> Normalise
  Fountain --> Normalise
  Arcade --> Normalise
  Normalise --> Board[Night board]
  Board --> Archive
  Board -. page .-> Security
\`\`\`
`
