// PLAZA OPS mock data: the night-security desk of the Evergreen Galleria, an imaginary two-level
// mall that opened in 1983. Every store, person and place here is invented.

export const MALL = { name: 'Evergreen Galleria', est: 1983 } as const

export type Level = 'L1' | 'L2'
export const LEVELS: readonly Level[] = ['L1', 'L2']

/** After close, a storefront is secured, open late, left unsecured, or in alarm. */
export type StoreStatus = 'Secured' | 'Open late' | 'Unsecured' | 'Alarm'

export interface Store {
  id: string
  name: string
  category: string
  floor: Level
  status: StoreStatus
  footfall: number
  manager: string
  since: number
  longitude: number
  latitude: number
}

export const STORES: Store[] = [
  { id: 'K-01', name: 'Rewind Video', category: 'Video rental', floor: 'L1', status: 'Open late', footfall: 412, manager: 'D. Okafor', since: 1984, longitude: -80.2022, latitude: 25.7697 },
  { id: 'K-02', name: 'Groove Bin Records', category: 'Music', floor: 'L1', status: 'Secured', footfall: 1284, manager: 'J. Park', since: 1983, longitude: -80.2015, latitude: 25.7703 },
  { id: 'K-03', name: 'Fountain Court', category: 'Landmark', floor: 'L1', status: 'Alarm', footfall: 3120, manager: 'Facilities', since: 1983, longitude: -80.2000, latitude: 25.7700 },
  { id: 'K-04', name: 'Hartwell & Lane', category: 'Department store', floor: 'L1', status: 'Secured', footfall: 5480, manager: 'E. Hartwell', since: 1983, longitude: -80.2038, latitude: 25.7700 },
  { id: 'K-05', name: 'Kessler & Daughters', category: 'Department store', floor: 'L1', status: 'Secured', footfall: 4210, manager: 'R. Kessler', since: 1983, longitude: -80.1962, latitude: 25.7700 },
  { id: 'K-06', name: 'Silicon Corner Computers', category: 'Electronics', floor: 'L1', status: 'Unsecured', footfall: 638, manager: 'H. Lindqvist', since: 1985, longitude: -80.1985, latitude: 25.7697 },
  { id: 'K-07', name: 'Quarter Horizon Arcade', category: 'Arcade', floor: 'L2', status: 'Open late', footfall: 2210, manager: 'R. Vance', since: 1984, longitude: -80.2018, latitude: 25.7703 },
  { id: 'K-08', name: 'Twist & Salt Pretzels', category: 'Food court', floor: 'L2', status: 'Secured', footfall: 1876, manager: 'M. Castillo', since: 1983, longitude: -80.2004, latitude: 25.7712 },
  { id: 'K-09', name: 'Snowcap Frozen Yogurt', category: 'Food court', floor: 'L2', status: 'Unsecured', footfall: 954, manager: 'S. Moreau', since: 1986, longitude: -80.1996, latitude: 25.7712 },
  { id: 'K-10', name: 'Starlite Twin Cinema', category: 'Cinema', floor: 'L2', status: 'Open late', footfall: 1530, manager: 'A. Nwosu', since: 1983, longitude: -80.1977, latitude: 25.7711 },
  { id: 'K-11', name: 'Velvet Rope Formalwear', category: 'Apparel', floor: 'L2', status: 'Secured', footfall: 322, manager: 'P. Duval', since: 1987, longitude: -80.1985, latitude: 25.7697 },
]

export const STATUS_COLOR: Record<StoreStatus, 'success' | 'blue' | 'warning' | 'danger'> = {
  Secured: 'success',
  'Open late': 'blue',
  Unsecured: 'warning',
  Alarm: 'danger',
}

/** The night patrol's swipe points: an officer badges each one on every round. */
export interface Checkpoint {
  id: string
  name: string
  floor: Level
  lastSwipe: string
  officer: string
  longitude: number
  latitude: number
}

export const CHECKPOINTS: Checkpoint[] = [
  { id: 'CP-1', name: 'Loading dock', floor: 'L1', lastSwipe: '01:12', officer: 'Officer Reyes', longitude: -80.2040, latitude: 25.7711 },
  { id: 'CP-2', name: 'South entrance', floor: 'L1', lastSwipe: '01:19', officer: 'Officer Reyes', longitude: -80.2000, latitude: 25.7688 },
  { id: 'CP-3', name: 'Fountain court', floor: 'L1', lastSwipe: '01:24', officer: 'Officer Reyes', longitude: -80.2008, latitude: 25.7700 },
  { id: 'CP-4', name: 'East anchor gate', floor: 'L1', lastSwipe: '00:51', officer: 'Officer Brandt', longitude: -80.1968, latitude: 25.7692 },
  { id: 'CP-5', name: 'Food court', floor: 'L2', lastSwipe: '01:31', officer: 'Officer Brandt', longitude: -80.2000, latitude: 25.7716 },
  { id: 'CP-6', name: 'Cinema lobby', floor: 'L2', lastSwipe: '01:36', officer: 'Officer Brandt', longitude: -80.1974, latitude: 25.7708 },
  { id: 'CP-7', name: 'Arcade bridge', floor: 'L2', lastSwipe: '00:47', officer: 'Officer Reyes', longitude: -80.2020, latitude: 25.7700 },
]

// ---------------------------------------------------------------- floor plan

type Ring = [number, number][]
const close = (ring: Ring): Ring => [...ring, ring[0]]
const feature = (id: string, outer: Ring, hole?: Ring): GeoJSON.Feature => ({
  type: 'Feature',
  properties: { id },
  geometry: { type: 'Polygon', coordinates: hole ? [close(outer), close([...hole].reverse())] : [close(outer)] },
})
const box = (w: number, s: number, e: number, n: number): Ring => [[w, s], [e, s], [e, n], [w, n]]
const octagon = (cx: number, cy: number, r: number): Ring =>
  Array.from({ length: 8 }, (_, i) => {
    const a = (Math.PI / 4) * i + Math.PI / 8
    return [cx + r * Math.cos(a), cy + r * Math.sin(a) * 0.9] as [number, number]
  })

const COURT = octagon(-80.2000, 25.7700, 0.0008)
/** Level 2's opening over the court: inside the galleries, so the outline stays a valid polygon. */
const VOID = octagon(-80.2000, 25.7700, 0.0005)

/** Each level's outline, drawn by MapView as its "land". Level 2 has a void over the fountain
 *  court below it, and the food court and the cinema wing sit up there. */
export const FLOOR_PLANS: Record<Level, GeoJSON.FeatureCollection> = {
  L1: {
    type: 'FeatureCollection',
    features: [
      feature('concourse', box(-80.2030, 25.7694, -80.1970, 25.7706)),
      feature('west-anchor', box(-80.2046, 25.7687, -80.2030, 25.7713)),
      feature('east-anchor', box(-80.1970, 25.7687, -80.1954, 25.7713)),
      feature('fountain-court', COURT),
      feature('south-entrance', box(-80.2005, 25.7686, -80.1995, 25.7694)),
      feature('loading-dock', box(-80.2046, 25.7713, -80.2034, 25.7716)),
    ],
  },
  L2: {
    type: 'FeatureCollection',
    features: [
      feature('galleries', box(-80.2030, 25.7694, -80.1970, 25.7706), VOID),
      feature('west-anchor-upper', box(-80.2046, 25.7687, -80.2030, 25.7713)),
      feature('east-anchor-upper', box(-80.1970, 25.7687, -80.1954, 25.7713)),
      feature('food-court', box(-80.2010, 25.7706, -80.1990, 25.7718)),
      feature('cinema-wing', box(-80.1986, 25.7706, -80.1970, 25.7716)),
    ],
  },
}

/** The plan's corners, for fitting the map to the building. */
export const FLOOR_BOUNDS: [number, number][] = [[-80.2046, 25.7686], [-80.1954, 25.7718]]

/** Each level's patrol round, checkpoint to checkpoint. */
export const PATROLS: Record<Level, [number, number][]> = {
  L1: [[-80.2040, 25.7711], [-80.2040, 25.7692], [-80.2000, 25.7688], [-80.1968, 25.7692], [-80.1968, 25.7708], [-80.2008, 25.7708], [-80.2008, 25.7700], [-80.2040, 25.7711]],
  L2: [[-80.2020, 25.7700], [-80.2020, 25.7708], [-80.2000, 25.7716], [-80.1974, 25.7708], [-80.1974, 25.7692], [-80.2020, 25.7692], [-80.2020, 25.7700]],
}

// ---------------------------------------------------------------- feeds

export const FEED_NODES = [
  { id: 'cctv-a', label: 'CCTV bank A', sublabel: 'cameras 1–24' },
  { id: 'cctv-b', label: 'CCTV bank B', sublabel: 'cameras 25–48' },
  { id: 'radio', label: 'Radio net', sublabel: 'static on ch 2', tone: 'warning' as const },
  { id: 'doors', label: 'Door contacts', sublabel: '62 doors' },
  { id: 'swipes', label: 'Checkpoint swipes', sublabel: '7 checkpoints' },
  { id: 'pa', label: 'PA system', sublabel: 'chimes off at close', tone: 'muted' as const },
  { id: 'normalise', label: 'Normalise', sublabel: 'stage' },
  { id: 'desk', label: 'Security desk', sublabel: 'fuse', tone: 'accent' as const },
  { id: 'log', label: 'Incident log', sublabel: 'sink' },
  { id: 'callbox', label: 'Police callbox', sublabel: 'line down', tone: 'danger' as const },
].map((n) => ({ ...n, width: 132 }))

export const FEED_EDGES = [
  { id: 'f1', source: 'cctv-a', target: 'normalise', animated: true },
  { id: 'f2', source: 'cctv-b', target: 'normalise', animated: true },
  { id: 'f3', source: 'radio', target: 'normalise', animated: true, label: 'lagging' },
  { id: 'f4', source: 'doors', target: 'normalise', animated: true },
  { id: 'f5', source: 'swipes', target: 'normalise', animated: true },
  { id: 'f6', source: 'pa', target: 'normalise', ended: true },
  { id: 'f7', source: 'normalise', target: 'desk', animated: true },
  { id: 'f8', source: 'desk', target: 'log', animated: true },
  { id: 'f9', source: 'desk', target: 'callbox' },
]

// ---------------------------------------------------------------- telemetry

/** 22:00 to 04:00 on an imaginary night in 1986, in Unix seconds. */
export const NIGHT_START = Date.UTC(1986, 10, 27, 22) / 1000
export const MINUTES = Array.from({ length: 360 }, (_, i) => NIGHT_START + i * 60)
export const ACTIVITY = {
  motion: MINUTES.map((_, i) => Math.max(0, Math.round(48 * Math.exp(-i / 60) + 5 + 4 * Math.sin(i / 9)))),
  radio: MINUTES.map((_, i) => (i > 200 && i < 214 ? null : Math.max(0, Math.round(10 + 6 * Math.abs(Math.sin(i / 17)) + (i % 45 < 4 ? 12 : 0))))),
  doors: MINUTES.map((_, i) => Math.max(0, Math.round(30 * Math.exp(-i / 40) + 2 + 2 * Math.cos(i / 7)))),
}

/** Per 10 minutes across the night, for the replay lanes. */
export const LANE_START = NIGHT_START * 1000
export const LANE_END = LANE_START + 6 * 3_600_000
export const DOOR_EVENTS = Array.from({ length: 36 }, (_, i) => Math.max(0, Math.round(40 * Math.exp(-i / 8) + ((i * 3) % 4))))
export const RADIO_KEYS = Array.from({ length: 36 }, (_, i) => Math.round(12 + 8 * Math.sin(i / 4) + ((i * 7) % 5)))
export const SWIPES = [0.4, 0.8, 1.3, 1.9, 2.4, 3.1, 3.6, 4.2, 4.9, 5.5].map((h) => LANE_START + h * 3_600_000)

/** Ceiling height along the concourse, west to east; the skylight dome over the fountain court. */
export const CEILING = Array.from({ length: 61 }, (_, i) => {
  const d = i * 10
  const dome = Math.max(0, 9 * Math.cos(((d - 300) / 90) * (Math.PI / 2)))
  return { distance_m: d, height_m: i >= 18 && i <= 19 ? null : Math.round((7 + (Math.abs(d - 300) < 90 ? dome : 0) + 0.6 * Math.sin(i / 2)) * 10) / 10 }
})

/** How long each patrol round took tonight and this month, in minutes. */
export const ROUND_BINS = Array.from({ length: 16 }, (_, i) => ({
  from: 15 + i * 5,
  to: 20 + i * 5,
  count: Math.round(120 * Math.exp(-((i - 5) ** 2) / 6) + 30 * Math.exp(-((i - 11) ** 2) / 4) + 4),
}))

// ---------------------------------------------------------------- config

export const CONFIG_JSON = `{
  "mall": "Evergreen Galleria",
  "established": 1983,
  "close_at": "21:00",
  "night_mode": {
    "pa": "chimes",
    "fountain": false,
    "sign_brightness": 0.8,
    "patrol_round_min": 45
  },
  "checkpoints": ["CP-1", "CP-2", "CP-3", "CP-4", "CP-5", "CP-6", "CP-7"]
}`

export const RELEASE_NOTES = `### Security desk 2.6

The desk now fuses **every** feed before it calls the police, so one door left on the latch no
longer brings a squad car out.

- A missed checkpoint swipe raises a *warning*; two in a row page the duty sergeant.
- The PA chimes end at close and show as an ended feed.
- Radio traffic is counted in ten-minute buckets, so static on channel 2 stands out.

\`\`\`mermaid
flowchart LR
  Doors --> Normalise
  Swipes[Checkpoint swipes] --> Normalise
  Radio[Radio net] --> Normalise
  Normalise --> Desk[Security desk]
  Desk --> Log[Incident log]
  Desk -. call .-> Police[Police callbox]
\`\`\`
`
