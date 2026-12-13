/**
 * chromeTheme.ts — the single TypeScript-side source of truth for the dark/light chrome
 * palette (Phase 89 Light Mode, plan 01, D-11).
 *
 * WHY THIS FILE EXISTS: deck.gl layers, the landing canvas render loop (Canvas2D), and Leaflet
 * `PathOptions`/`divIcon` SVG strings cannot read CSS custom properties. Every one of those
 * render surfaces must import a typed value directly — never `getComputedStyle` inside a render
 * path (D-11's hard rule).
 *
 * TWO HALVES:
 * 1. Twenty CSS-mirrored scalar fields — these mirror `global.css`'s `:root` / `[data-theme="light"]`
 *    custom-property blocks 1:1 (same 19 D-03 tokens plus `--color-link-hover`, which is a raw hex
 *    literal in `global.css`, not a `var()`). `theme.test.ts`'s drift gate parses `global.css` at
 *    test time and asserts these values match exactly — do NOT hand-edit one without the other.
 * 2. JS-only groups/scalars with NO CSS custom-property equivalent — consumed directly by Canvas2D,
 *    Leaflet, MapLibre and plain-object lookups (severity ramp, landing canvas basemap half and
 *    tracks, the app maps' colours and glow, offline vector basemap, badge fills).
 *
 * `DARK_THEME`'s 20 scalar fields are byte-identical to the current (pre-Phase-89) `:root`
 * declarations — dark mode is a provable no-op. `LIGHT_THEME`'s values are transcribed verbatim
 * from `89-UI-SPEC.md`'s computed WCAG contrast table; do not re-derive them by algorithmic
 * inversion (D-01).
 */

export type ThemeName = 'dark' | 'light'

/**
 * The look: a whole visual style that comes in both themes (#52). `standard` is the Elite Command
 * look every app has always had and stays the default; `vaporwave` follows `DESIGN-CONTRACT.md`;
 * `vice` is vaporwave with every effect turned on and is exempt from the contract (see its
 * "Vice look" section). A look never changes what `ThemeName` means: dark and light are still
 * the two modes, and each look has its own dark and light palette.
 */
export type LookName = 'standard' | 'vaporwave' | 'vice'

/** Every look, in picker order. */
export const LOOK_NAMES: readonly LookName[] = ['standard', 'vaporwave', 'vice']

/** An `[r, g, b]` colour for Canvas2D render paths that build their own `rgba()` strings. */
export type Rgb = [number, number, number]

/**
 * How strongly a look makes map lines glow (#66): `none` in `standard`, `full` neon on a look's
 * dark theme, a soft `halo` on its light theme. Read the numbers from `MAP_GLOW`.
 */
export type MapGlow = 'none' | 'halo' | 'full'

/**
 * What each glow strength means on a render path (#66). The glow is a second stroke under the
 * crisp line: `width` pixels wide, blurred by `blur` pixels, drawn at `opacity` in the line's own
 * colour. MapLibre: `line-width`, `line-blur`, `line-opacity`. Canvas2D: `shadowBlur = blur`
 * with the colour at `opacity`. `none` draws nothing.
 */
export const MAP_GLOW: Readonly<Record<MapGlow, Readonly<{ width: number; blur: number; opacity: number }>>> = {
  none: { width: 0, blur: 0, opacity: 0 },
  halo: { width: 5, blur: 4, opacity: 0.3 },
  full: { width: 6, blur: 4, opacity: 0.7 },
}

export interface ChromeTheme {
  // === 20 CSS-mirrored scalar fields (19 D-03 tokens + --color-link-hover) ===
  colorBgPrimary: string
  colorBgSecondary: string
  colorAccent: string
  colorTextPrimary: string
  colorTextSecondary: string
  colorDestructive: string
  colorGlassBg: string
  colorGlassBorder: string
  surfaceLayer2: string
  borderStrong: string
  textMuted: string
  textInverse: string
  brandPrimaryHover: string
  brandPrimaryActive: string
  brandSubtle: string
  shadowStandard: string
  shadowDeep: string
  statusWarning: string
  statusSuccess: string
  statusInfo: string
  /** Raw hex in global.css (not a `var()`) — the `.wiki-link`/`.wiki-md a` hover color. */
  colorLinkHover: string

  // === JS-only groups — no CSS custom-property equivalent ===

  /**
   * The shared four-color-plus-two severity ramp (D-14, originally extracted from the since-
   * retired mesh topology graph), plus a `fallback` key carrying that graph's previously-unnamed default
   * (`|| '#8aa0b5'`) and its light counterpart — a new finding surfaced by 89-RESEARCH.md Q3,
   * not individually named in CONTEXT.md/UI-SPEC.md.
   */
  severityRamp: {
    live: string
    lagging: string
    degraded: string
    stale: string
    offline: string
    gps: string
    fallback: string
  }

  /** The landing canvas's basemap-half palette (Component Contract §11, D-12). The
   * ship/plane/ping/beacon track colours are a separate group, `landingTracks` (#66): theme-
   * invariant burnt orange under `standard`, the look's neon under `vaporwave` and `vice`. */
  landingBasemap: {
    bg: string
    bgCenter: string
    land: string
    landBorder: string
    graticule: string
    portNode: string
  }

  /**
   * Canvas2D `globalCompositeOperation` for the landing canvas's track/pulse draw passes
   * (Phase 89 plan 13 gap-closure). Deliberately kept OUTSIDE `landingBasemap` — a blend mode is
   * engine compositing behavior, not a color, and must not count against the D-12 strict six-key
   * gate. The track COLORS (`CONFIG.ship`/`plane`/`ping`/`beacon` in `c2MapData.ts`) live in
   * `landingTracks` and, under `standard`, stay theme-invariant in both themes, exactly as D-12
   * specifies — this field only changes HOW those colors are composited onto the basemap.
   *
   * Root cause this exists to fix: `'lighter'` (additive: result = src*alpha + dst, clamped) is
   * correct on the dark basemap (adds an orange glow to near-black land) but SATURATES TO WHITE on
   * the light basemap's near-white land/bgCenter, making tracks/pulses render invisibly regardless
   * of their declared RGB — no color choice can fix an additive-blend problem. DARK keeps
   * `'lighter'` byte-identical (the shipped glow aesthetic). LIGHT uses normal `'source-over'`
   * alpha compositing so the declared burnt-orange color is what actually paints.
   */
  landingTrackBlendMode: GlobalCompositeOperation

  /**
   * The title screen's ambient tracks and pulses (#66): OpenStare's `c2MapData.ts` `CONFIG.ship`,
   * `plane`, `ping` and `beacon` colours. They are ambient animation, not symbology, so a look
   * repaints them in its neon; `standard` keeps OpenStare's burnt orange in both themes, byte for
   * byte. Tracks are drawn from `tail`; `head` is the look's colour and `tail` the same hue, dimmer.
   */
  landingTracks: {
    ship: { head: Rgb; tail: Rgb }
    plane: { head: Rgb; tail: Rgb }
    ping: Rgb
    beacon: Rgb
  }

  /**
   * The title screen's radar sweep (#66), vice only (`null` in every other look): a faint line
   * turning once every `periodS` seconds about the map's centre, trailing a soft wedge of
   * `wedgeDeg` degrees, drawn above the land and beneath the tracks. Never drawn under
   * `prefers-reduced-motion`.
   */
  landingRadarSweep: { color: string; periodS: number; wedgeDeg: number } | null

  /**
   * How strongly map lines glow in this look and theme (#66): the title screen's `landBorder`,
   * the app maps' major roads and borders, and `MapView`'s borders and selection ring. See
   * `MAP_GLOW` for the numbers.
   */
  mapGlow: MapGlow

  /**
   * The app maps' colours (#66). OpenStare builds its basemap from these under `vaporwave` and
   * `vice` (dark only; it keeps its own basemap under `standard`), and `MapView` draws its
   * built-in basemap from them in every look and theme: `standard`'s values are MapView's
   * offline colours from before #66, so it renders exactly as it did. Data colours (points,
   * lines, areas, tracks) never come from here: they stay the caller's.
   */
  appMap: {
    water: string
    land: string
    /** The land fill's opacity over `water`. */
    landOpacity: number
    roadMinor: string
    /** Glows (`mapGlow`). */
    roadMajor: string
    /** Country and admin borders; they glow (`mapGlow`). */
    border: string
    /** Meets WCAG AA (4.5:1) against `water` and `land`. */
    placeLabel: string
    /** The coordinate grid: MGRS and graticule lines. */
    grid: string
    /** The ring round a selected feature; it glows (`mapGlow`). */
    selectionRing: string
  }

  /** The airgap offline PMTiles basemap's container background (D-10, Component Contract §9;
   * `ocean` is `StareMapEngine.tsx`/`MapLayout.tsx`'s pre-paint backdrop — hardcoded black at four
   * sites originally, so the "pale ocean is free" UI-SPEC claim does not hold; see plan 89-09).
   * Phase 134 plan 20 removed `countryBorder`/`landFill`/`landFillOpacity`/`admin1Border` — those
   * were `CountriesLayer.tsx`/`Admin1Layer.tsx`'s Leaflet `PathOptions` for the retired
   * embedded-GeoJSON Natural Earth rendering, deleted along with those two components once
   * `StareMapEngine`'s bundled PMTiles planet extract became the one offline builtin (D-01/D-03).
   *
   * `countryBorder`/`landFill`/`landFillOpacity`/`admin1Border` were stareSDK's standalone
   * `MapView`'s offline land/border style until #66, when it moved to `appMap`; they are kept for
   * existing readers. */
  offlineBasemap: {
    ocean: string
    countryBorder: string
    landFill: string
    landFillOpacity: number
    admin1Border: string
  }

  /** BADGE_BG's per-theme map (D-14) — stays raw hex in both themes because `contrastText()`
   * needs `parseInt`-able hex, not a `var()` string (standing CLAUDE.md exception). */
  badgeBg: Record<'grey' | 'brand' | 'blue' | 'success' | 'warning' | 'danger', string>

  /**
   * StareMapEngine's offline PMTiles default basemap flavor (Phase 134 plan 09, D-02). JS-only —
   * no CSS custom-property equivalent, since `@protomaps/basemaps`' `namedFlavor()` takes this
   * exact string and MapLibre style JSON generation happens in
   * `lib/mapEngine/adapters/pmtilesBasemap.ts`, never in a render path that could read
   * `getComputedStyle`. `StareMapEngine.tsx`'s `basemapSpecFor` is the one reader.
   */
  basemapFlavor: 'dark' | 'light'

  /**
   * Canvas-usable shadow fill for the vertical-stack spiderfy box (Phase 114, D-02/D-06) —
   * `shadowStandard`/`shadowDeep` above are full CSS `box-shadow` shorthand STRINGS (offset + blur
   * + color combined), unusable by a deck.gl `getFillColor` accessor, which needs a plain
   * `[r, g, b, a]` tuple. This pair restates each theme's own `shadowStandard` color/alpha as a
   * canvas-consumable scalar split — same standing exception as `badgeBg` and
   * `offlineBasemap` above ("JS-only groups/scalars with NO CSS custom-property equivalent").
   */
  spiderfyBoxShadowRgb: [number, number, number]
  spiderfyBoxShadowAlpha: number
}

export const DARK_THEME: ChromeTheme = {
  colorBgPrimary: '#0B0F14',
  colorBgSecondary: '#11161D',
  colorAccent: '#0FAF73',
  colorTextPrimary: '#E8EEF5',
  colorTextSecondary: '#93A4B8',
  colorDestructive: '#E03C3C',
  colorGlassBg: '#151C24',
  colorGlassBorder: '#263241',
  surfaceLayer2: '#1B2430',
  borderStrong: '#2F3E52',
  textMuted: '#6E7F93',
  textInverse: '#0B0F14',
  brandPrimaryHover: '#14C987',
  brandPrimaryActive: '#0B8C5C',
  brandSubtle: 'rgba(15, 175, 115, 0.12)',
  shadowStandard: '0 4px 12px rgba(0, 0, 0, 0.35)',
  shadowDeep: '0 12px 32px rgba(0, 0, 0, 0.45)',
  statusWarning: '#F5A623',
  statusSuccess: '#1DB954',
  statusInfo: '#3B82F6',
  colorLinkHover: '#5B9BFF',

  severityRamp: {
    live: '#22c55e',
    lagging: '#eab308',
    degraded: '#f59e0b',
    stale: '#ef4444',
    offline: '#6b7280',
    gps: '#a855f7',
    fallback: '#8aa0b5',
  },

  landingBasemap: {
    bg: '#080a0c',
    bgCenter: '#0e1318',
    land: '#1b2026',
    landBorder: '#2b333b',
    graticule: 'rgba(120,170,205,0.06)',
    portNode: 'rgba(150,180,200,0.06)',
  },

  // Byte-identical to the shipped `'lighter'` additive glow — dark mode is a provable no-op.
  landingTrackBlendMode: 'lighter',

  // OpenStare's c2MapData.ts CONFIG colours, byte for byte (#66): standard keeps its burnt orange.
  landingTracks: {
    ship: { head: [204, 104, 36], tail: [160, 80, 22] },
    plane: { head: [212, 112, 42], tail: [188, 94, 26] },
    ping: [198, 100, 30],
    beacon: [184, 92, 26],
  },
  landingRadarSweep: null,
  mapGlow: 'none',

  // water/land/landOpacity/border are offlineBasemap's ocean/landFill/landFillOpacity/countryBorder
  // and selectionRing is colorTextPrimary: MapView's colours before #66, so standard is unchanged.
  appMap: {
    water: '#000000',
    land: '#14141a',
    landOpacity: 0.55,
    roadMinor: '#26262d',
    roadMajor: '#4a4a52',
    border: '#4a4a52',
    placeLabel: '#93A4B8',
    grid: 'rgba(120,170,205,0.25)',
    selectionRing: '#E8EEF5',
  },

  offlineBasemap: {
    ocean: '#000000',
    countryBorder: '#4a4a52',
    landFill: '#14141a',
    landFillOpacity: 0.55,
    admin1Border: '#3f3f47',
  },

  badgeBg: {
    grey: '#64748B',
    brand: '#0FAF73',
    blue: '#3B82F6',
    success: '#1DB954',
    warning: '#F5A623',
    danger: '#E03C3C',
  },


  // Restates shadowStandard's own 'rgba(0, 0, 0, 0.35)' as a canvas-usable tuple (Phase 114, D-02).
  spiderfyBoxShadowRgb: [0, 0, 0],
  spiderfyBoxShadowAlpha: 0.35,

  basemapFlavor: 'dark',
}

export const LIGHT_THEME: ChromeTheme = {
  colorBgPrimary: '#F8F7F6',
  colorBgSecondary: '#F1EFEC',
  // Phase 89 plan 12, D-16/UAT-2: moved from #0C7A4C (failed AA on glass-bg, 4.32:1) to
  // #0A6440 — chosen for WCAG parity with dark's own accent profile, not maximum contrast.
  // Mirrored in global.css's [data-theme="light"] block in the same commit (89-01's drift
  // gate asserts the two never disagree).
  colorAccent: '#0A6440',
  colorTextPrimary: '#1B232B',
  colorTextSecondary: '#4B6072',
  colorDestructive: '#C62F2F',
  colorGlassBg: '#E9E6E2',
  colorGlassBorder: '#C4B9A5',
  surfaceLayer2: '#DCD7D1',
  borderStrong: '#8C7F6B',
  textMuted: '#52667A',
  textInverse: '#FFFFFF',
  // Re-derived from the new colorAccent using the same proportional darken ratios the old
  // #0C7A4C -> #0A6B42/#075A38 ladder used, so accent > hover > active lightness ordering
  // still holds (the old pair sat BETWEEN the new, darker accent and black).
  brandPrimaryHover: '#085838',
  brandPrimaryActive: '#064A2F',
  brandSubtle: 'rgba(15, 175, 115, 0.16)',
  shadowStandard: '0 4px 12px rgba(23, 21, 15, 0.10)',
  shadowDeep: '0 12px 32px rgba(23, 21, 15, 0.16)',
  statusWarning: '#9A5A0A',
  statusSuccess: '#127A3A',
  statusInfo: '#1D4ED8',
  colorLinkHover: '#15399E',

  // D-14: light variant, same distinct hue family as dark — never collapses into --status-*.
  severityRamp: {
    live: '#166534',
    lagging: '#854D0E',
    degraded: '#9A3E0A',
    stale: '#B91C1C',
    offline: '#374151',
    gps: '#7E22CE',
    // Same ~209deg slate-blue hue family as dark's #8aa0b5 (209.3deg), darkened for AA on light
    // surfaces — 6.76:1/6.31:1/5.82:1 vs bg-primary/bg-secondary/glass-bg (all clear 4.5:1).
    fallback: '#46596B',
  },

  landingBasemap: {
    bg: '#F6F4F1',
    bgCenter: '#FBFAF8',
    // Phase 89 plan 13 gap-closure, live UAT: was #E4DFD3 (warm tan) — operator wants a shade of
    // grey. Neutral (desaturated) grey holding the SAME lightness relationship as the retired tan
    // pair (fill ~86% L, border ~72% L, ~14.5pt gap) so the border stays visibly darker without
    // going harsh. bg/bgCenter (warm off-white ocean tone) and the blue-tinted graticule/portNode
    // washes were left untouched — checked, they still read coherently against the new grey land.
    land: '#DCDCDC',
    landBorder: '#B7B7B7',
    graticule: 'rgba(70,90,110,0.08)',
    portNode: 'rgba(90,110,130,0.10)',
  },

  // Phase 89 plan 13 gap-closure: root-cause fix for "ships/pulses invisible in light mode".
  // `'lighter'` additively saturates to white against near-white land/bgCenter — no declared
  // track color can survive that. Normal alpha compositing lets the theme-invariant burnt-orange
  // colors (`landingTracks` below) actually paint.
  landingTrackBlendMode: 'source-over',

  // Theme-invariant under standard: the same burnt orange as dark (#66).
  landingTracks: {
    ship: { head: [204, 104, 36], tail: [160, 80, 22] },
    plane: { head: [212, 112, 42], tail: [188, 94, 26] },
    ping: [198, 100, 30],
    beacon: [184, 92, 26],
  },
  landingRadarSweep: null,
  mapGlow: 'none',

  // As in dark: MapView's pre-#66 colours (offlineBasemap and colorTextPrimary).
  appMap: {
    water: '#F8F7F6',
    land: '#E6E1D3',
    landOpacity: 0.85,
    roadMinor: '#D9D3C7',
    roadMajor: '#B3AA99',
    border: '#8B8378',
    placeLabel: '#4B6072',
    grid: 'rgba(70,90,110,0.30)',
    selectionRing: '#1B232B',
  },

  offlineBasemap: {
    ocean: '#F8F7F6',
    countryBorder: '#8B8378',
    landFill: '#E6E1D3',
    landFillOpacity: 0.85,
    // Proportionally dimmer than countryBorder in light, matching the dark ratio
    // (admin1Border:countryBorder contrast-vs-bg ≈ 0.84 in dark; #9A917F ≈ 0.83 in light).
    admin1Border: '#9A917F',
  },

  badgeBg: {
    grey: '#475569',
    // Tracks colorAccent (light) — moved with it in the same D-16/UAT-2 accent change above.
    brand: '#0A6440',
    blue: '#1D4ED8',
    success: '#127A3A',
    warning: '#9A5A0A',
    danger: '#C62F2F',
  },

  // Olive-lime green (hue ~88deg), deliberately distinct from --color-accent's ~155deg teal-green
  // hue (~66.5deg hue distance) so the tool-call/reasoning-step visual distinction survives light
  // mode. Contrast: 5.94:1 / 5.53:1 / 5.11:1 vs bg-primary/bg-secondary/glass-bg — all clear 4.5:1.

  // Restates shadowStandard's own 'rgba(23, 21, 15, 0.10)' as a canvas-usable tuple (Phase 114, D-02).
  spiderfyBoxShadowRgb: [23, 21, 15],
  spiderfyBoxShadowAlpha: 0.10,

  basemapFlavor: 'light',
}

// === Looks (#52) =================================================================================
//
// Each look's dark and light palette. The 21 CSS-mirrored fields are drift-tested against the
// matching `[data-look="…"][data-theme="…"]` block in global.css by `looks.test.ts`, exactly as
// DARK_THEME / LIGHT_THEME are against `:root` / `[data-theme="light"]`. Every text, semantic,
// badge and severity colour clears WCAG AA against every surface it sits on (also gated there);
// unlike standard dark there are no known gaps to carry.
//
// The shadow tokens carry the neon glow: the FIRST rgba() in `shadowDeep` stays the dark drop
// colour, because SideNav reads it back out as its edge tint.

/** Vaporwave · dark — a 1995 mall at 2 a.m.: indigo night, hot pink, cyan and mint neon. */
export const VAPORWAVE_DARK: ChromeTheme = {
  colorBgPrimary: '#1A0B2E',
  colorBgSecondary: '#211037',
  colorAccent: '#FF71CE',
  colorTextPrimary: '#FDF2FF',
  colorTextSecondary: '#E0BFFF',
  colorDestructive: '#FF6B8B',
  colorGlassBg: '#2A1446',
  colorGlassBorder: '#5B2A86',
  surfaceLayer2: '#35195A',
  borderStrong: '#9B5FD6',
  textMuted: '#BB9BDC',
  textInverse: '#1A0B2E',
  brandPrimaryHover: '#FF9BDC',
  brandPrimaryActive: '#FF4FBF',
  brandSubtle: 'rgba(255, 113, 206, 0.14)',
  shadowStandard: '0 4px 12px rgba(5, 0, 15, 0.55), 0 0 14px rgba(255, 113, 206, 0.22)',
  shadowDeep: '0 12px 32px rgba(5, 0, 15, 0.65), 0 0 28px rgba(1, 205, 254, 0.22)',
  statusWarning: '#FFFB96',
  statusSuccess: '#05FFA1',
  statusInfo: '#01CDFE',
  colorLinkHover: '#7DE8FF',

  severityRamp: {
    live: '#5CFFB8',
    lagging: '#FFE66D',
    degraded: '#FFB067',
    stale: '#FF7A9A',
    offline: '#B4A6CF',
    gps: '#C99BFF',
    fallback: '#A5BCEB',
  },

  landingBasemap: {
    bg: '#120720',
    bgCenter: '#1E0D35',
    land: '#2A1446',
    landBorder: '#B967FF',
    graticule: 'rgba(255,113,206,0.18)',
    portNode: 'rgba(1,205,254,0.12)',
  },

  landingTrackBlendMode: 'lighter',

  landingTracks: {
    ship: { head: [255, 113, 206], tail: [199, 88, 161] },
    plane: { head: [1, 205, 254], tail: [1, 180, 224] },
    ping: [255, 113, 206],
    beacon: [1, 205, 254],
  },
  landingRadarSweep: null,
  mapGlow: 'full',

  appMap: {
    water: '#12062A',
    land: '#24103D',
    landOpacity: 1,
    roadMinor: '#4A2373',
    roadMajor: '#FF71CE',
    border: '#B967FF',
    placeLabel: '#E0BFFF',
    grid: 'rgba(1,205,254,0.40)',
    selectionRing: '#FF71CE',
  },

  offlineBasemap: {
    ocean: '#12062A',
    countryBorder: '#B967FF',
    landFill: '#2A1446',
    landFillOpacity: 0.7,
    admin1Border: '#6B3FA0',
  },

  badgeBg: {
    grey: '#8F7DB0',
    brand: '#FF71CE',
    blue: '#01CDFE',
    success: '#05FFA1',
    warning: '#FFFB96',
    danger: '#FF6B8B',
  },


  spiderfyBoxShadowRgb: [5, 0, 15],
  spiderfyBoxShadowAlpha: 0.55,

  basemapFlavor: 'dark',
}

/** Vaporwave · light — a pastel sky: pink-white haze, lavender glass, deep magenta and teal ink. */
export const VAPORWAVE_LIGHT: ChromeTheme = {
  colorBgPrimary: '#FFF4FB',
  colorBgSecondary: '#FCEAF6',
  colorAccent: '#A3136F',
  colorTextPrimary: '#2D1048',
  colorTextSecondary: '#57357A',
  colorDestructive: '#B81D3C',
  colorGlassBg: '#F6E3F8',
  colorGlassBorder: '#E0B3E6',
  surfaceLayer2: '#EDD3F2',
  borderStrong: '#9C5BB5',
  textMuted: '#674889',
  textInverse: '#FFFFFF',
  brandPrimaryHover: '#8E0F60',
  brandPrimaryActive: '#760C50',
  brandSubtle: 'rgba(163, 19, 111, 0.10)',
  shadowStandard: '0 4px 14px rgba(90, 30, 110, 0.14), 0 0 12px rgba(255, 113, 206, 0.18)',
  shadowDeep: '0 12px 32px rgba(90, 30, 110, 0.20), 0 0 24px rgba(1, 205, 254, 0.18)',
  statusWarning: '#825300',
  statusSuccess: '#0A7350',
  statusInfo: '#0B6A9E',
  colorLinkHover: '#074E75',

  severityRamp: {
    live: '#11703F',
    lagging: '#715400',
    degraded: '#9A3F08',
    stale: '#AE1339',
    offline: '#5A4E6E',
    gps: '#7322C2',
    fallback: '#46557A',
  },

  landingBasemap: {
    bg: '#FFF1FA',
    bgCenter: '#FFF9FD',
    land: '#F3D9EF',
    landBorder: '#C27BD6',
    graticule: 'rgba(163,19,111,0.12)',
    portNode: 'rgba(11,106,158,0.10)',
  },

  landingTrackBlendMode: 'source-over',

  landingTracks: {
    ship: { head: [163, 19, 111], tail: [127, 15, 87] },
    plane: { head: [11, 106, 158], tail: [10, 93, 139] },
    ping: [163, 19, 111],
    beacon: [11, 106, 158],
  },
  landingRadarSweep: null,
  mapGlow: 'halo',

  // MapView only (OpenStare's app maps read the dark variants): dark's colour families on the
  // pastel sky, water matching offlineBasemap.ocean.
  appMap: {
    water: '#E9F6FF',
    land: '#F7DDF0',
    landOpacity: 1,
    roadMinor: '#E8C3E2',
    roadMajor: '#A3136F',
    border: '#9C5BB5',
    placeLabel: '#57357A',
    grid: 'rgba(11,106,158,0.35)',
    selectionRing: '#A3136F',
  },

  offlineBasemap: {
    ocean: '#E9F6FF',
    countryBorder: '#B07AC8',
    landFill: '#F7D9EE',
    landFillOpacity: 0.85,
    admin1Border: '#CDA2DC',
  },

  badgeBg: {
    grey: '#675681',
    brand: '#A3136F',
    blue: '#0B6A9E',
    success: '#0A7350',
    warning: '#825300',
    danger: '#B81D3C',
  },


  spiderfyBoxShadowRgb: [90, 30, 110],
  spiderfyBoxShadowAlpha: 0.14,

  basemapFlavor: 'light',
}

/** Vice · dark — midnight Miami: near-black violet, hot coral-pink, electric cyan, VHS glow. */
export const VICE_DARK: ChromeTheme = {
  colorBgPrimary: '#0D0221',
  colorBgSecondary: '#14052E',
  colorAccent: '#FF3E8A',
  colorTextPrimary: '#FFF0FA',
  colorTextSecondary: '#F5C6FF',
  colorDestructive: '#FF6A4D',
  colorGlassBg: '#1D0A3B',
  colorGlassBorder: '#6A1B7A',
  surfaceLayer2: '#2A0F52',
  borderStrong: '#D9349B',
  textMuted: '#CDA4EC',
  textInverse: '#0D0221',
  brandPrimaryHover: '#FF6FA6',
  brandPrimaryActive: '#FF2A7A',
  brandSubtle: 'rgba(255, 62, 138, 0.16)',
  shadowStandard: '0 4px 12px rgba(0, 0, 0, 0.6), 0 0 16px rgba(255, 62, 138, 0.35)',
  shadowDeep: '0 12px 32px rgba(0, 0, 0, 0.7), 0 0 32px rgba(45, 226, 230, 0.32)',
  statusWarning: '#FFD319',
  statusSuccess: '#2DFFB3',
  statusInfo: '#2DE2E6',
  colorLinkHover: '#8FF3F5',

  severityRamp: {
    live: '#7DFFC9',
    lagging: '#FFE45C',
    degraded: '#FF9F43',
    stale: '#FF5E86',
    offline: '#AD9BC9',
    gps: '#C77DFF',
    fallback: '#9EC1F0',
  },

  landingBasemap: {
    bg: '#07010F',
    bgCenter: '#14052E',
    land: '#1D0A3B',
    landBorder: '#FF3E8A',
    graticule: 'rgba(45,226,230,0.20)',
    portNode: 'rgba(45,226,230,0.16)',
  },

  landingTrackBlendMode: 'lighter',

  landingTracks: {
    ship: { head: [255, 62, 138], tail: [199, 48, 108] },
    plane: { head: [45, 226, 230], tail: [40, 199, 202] },
    ping: [45, 226, 230],
    beacon: [255, 62, 138],
  },
  landingRadarSweep: { color: 'rgba(45,226,230,0.07)', periodS: 8, wedgeDeg: 30 },
  mapGlow: 'full',

  appMap: {
    water: '#07010F',
    land: '#1A0836',
    landOpacity: 1,
    roadMinor: '#5A1868',
    roadMajor: '#2DE2E6',
    border: '#FF3E8A',
    placeLabel: '#F5C6FF',
    grid: 'rgba(255,62,138,0.40)',
    selectionRing: '#2DE2E6',
  },

  offlineBasemap: {
    ocean: '#07010F',
    countryBorder: '#FF3E8A',
    landFill: '#1D0A3B',
    landFillOpacity: 0.75,
    admin1Border: '#7A2A8F',
  },

  badgeBg: {
    grey: '#9583B8',
    brand: '#FF3E8A',
    blue: '#2DE2E6',
    success: '#2DFFB3',
    warning: '#FFD319',
    danger: '#FF6A4D',
  },


  spiderfyBoxShadowRgb: [0, 0, 0],
  spiderfyBoxShadowAlpha: 0.6,

  basemapFlavor: 'dark',
}

/** Vice · light — daytime Vice: peach-white sky, Miami pink, sea-foam teal, same VHS effects. */
export const VICE_LIGHT: ChromeTheme = {
  colorBgPrimary: '#FFF8F1',
  colorBgSecondary: '#FFEFE8',
  colorAccent: '#B3125A',
  colorTextPrimary: '#25103A',
  colorTextSecondary: '#5A2E5E',
  colorDestructive: '#B32D10',
  colorGlassBg: '#FDE6EE',
  colorGlassBorder: '#F0B2C9',
  surfaceLayer2: '#F6D2E0',
  borderStrong: '#C2185B',
  textMuted: '#6D3C6B',
  textInverse: '#FFFFFF',
  brandPrimaryHover: '#9A0F4D',
  brandPrimaryActive: '#800C40',
  brandSubtle: 'rgba(179, 18, 90, 0.10)',
  shadowStandard: '0 4px 14px rgba(120, 30, 70, 0.16), 0 0 14px rgba(255, 62, 138, 0.22)',
  shadowDeep: '0 12px 32px rgba(120, 30, 70, 0.22), 0 0 28px rgba(0, 191, 179, 0.24)',
  statusWarning: '#7F5200',
  statusSuccess: '#00704F',
  statusInfo: '#00687A',
  colorLinkHover: '#004C59',

  severityRamp: {
    live: '#0C6B3E',
    lagging: '#6F5000',
    degraded: '#9A3B00',
    stale: '#A6102F',
    offline: '#5E4F63',
    gps: '#7A1FB8',
    fallback: '#3F5A78',
  },

  landingBasemap: {
    bg: '#FFF4EA',
    bgCenter: '#FFFBF6',
    land: '#FCDDE6',
    landBorder: '#E0568E',
    graticule: 'rgba(0,150,160,0.14)',
    portNode: 'rgba(0,104,122,0.10)',
  },

  landingTrackBlendMode: 'source-over',

  landingTracks: {
    ship: { head: [179, 18, 90], tail: [140, 14, 70] },
    plane: { head: [0, 104, 122], tail: [0, 92, 107] },
    ping: [0, 104, 122],
    beacon: [179, 18, 90],
  },
  landingRadarSweep: { color: 'rgba(0,104,122,0.06)', periodS: 8, wedgeDeg: 30 },
  mapGlow: 'halo',

  // MapView only (OpenStare's app maps read the dark variants): dark's colour families by day,
  // water matching offlineBasemap.ocean.
  appMap: {
    water: '#DDF7F3',
    land: '#FFE3D6',
    landOpacity: 1,
    roadMinor: '#F3C3D3',
    roadMajor: '#00687A',
    border: '#C2185B',
    placeLabel: '#5A2E5E',
    grid: 'rgba(179,18,90,0.35)',
    selectionRing: '#00687A',
  },

  offlineBasemap: {
    ocean: '#DDF7F3',
    countryBorder: '#D0628F',
    landFill: '#FFE3D6',
    landFillOpacity: 0.9,
    admin1Border: '#EBA6BF',
  },

  badgeBg: {
    grey: '#6E5874',
    brand: '#B3125A',
    blue: '#00687A',
    success: '#00704F',
    warning: '#7F5200',
    danger: '#B32D10',
  },


  spiderfyBoxShadowRgb: [120, 30, 70],
  spiderfyBoxShadowAlpha: 0.16,

  basemapFlavor: 'light',
}

/** Every look's dark and light palette, keyed `[look][theme]`. */
export const LOOK_THEMES: Readonly<Record<LookName, Readonly<Record<ThemeName, ChromeTheme>>>> = {
  standard: { dark: DARK_THEME, light: LIGHT_THEME },
  vaporwave: { dark: VAPORWAVE_DARK, light: VAPORWAVE_LIGHT },
  vice: { dark: VICE_DARK, light: VICE_LIGHT },
}

/**
 * Resolve a `ChromeTheme` by theme and look — the one lookup point every non-CSS consumer should
 * use. `look` defaults to `standard`, so `themeFor('dark')` / `themeFor('light')` are unchanged.
 */
export function themeFor(name: ThemeName, look: LookName = 'standard'): ChromeTheme {
  const byTheme = LOOK_THEMES[look] ?? LOOK_THEMES.standard
  return name === 'light' ? byTheme.light : byTheme.dark
}
