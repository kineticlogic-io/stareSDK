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
 *    Leaflet, and plain-object lookups (severity ramp, landing canvas basemap half, offline vector
 *    basemap, badge fills, and the AI reasoning-step marker color).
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
   * ship/plane/ping/beacon burnt-orange track colors are theme-invariant and are NOT part of
   * this module — c2MapData.ts keeps them untouched. */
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
   * gate or the "track colors are theme-invariant" boundary (criterion 7). The four burnt-orange
   * track COLORS (`CONFIG.ship`/`plane`/`ping`/`beacon` in `c2MapData.ts`) stay theme-invariant in
   * both themes, exactly as D-12 specifies — this field only changes HOW those declared colors are
   * composited onto the basemap, never what they are.
   *
   * Root cause this exists to fix: `'lighter'` (additive: result = src*alpha + dst, clamped) is
   * correct on the dark basemap (adds an orange glow to near-black land) but SATURATES TO WHITE on
   * the light basemap's near-white land/bgCenter, making tracks/pulses render invisibly regardless
   * of their declared RGB — no color choice can fix an additive-blend problem. DARK keeps
   * `'lighter'` byte-identical (the shipped glow aesthetic). LIGHT uses normal `'source-over'`
   * alpha compositing so the declared burnt-orange color is what actually paints.
   */
  landingTrackBlendMode: GlobalCompositeOperation

  /** The airgap offline PMTiles basemap's container background (D-10, Component Contract §9;
   * `ocean` is `StareMapEngine.tsx`/`MapLayout.tsx`'s pre-paint backdrop — hardcoded black at four
   * sites originally, so the "pale ocean is free" UI-SPEC claim does not hold; see plan 89-09).
   * Phase 134 plan 20 removed `countryBorder`/`landFill`/`landFillOpacity`/`admin1Border` — those
   * were `CountriesLayer.tsx`/`Admin1Layer.tsx`'s Leaflet `PathOptions` for the retired
   * embedded-GeoJSON Natural Earth rendering, deleted along with those two components once
   * `StareMapEngine`'s bundled PMTiles planet extract became the one offline builtin (D-01/D-03).
   *
   * `countryBorder`/`landFill`/`landFillOpacity`/`admin1Border` remain for stareSDK's standalone
   * `MapView` (its offline land/border style), which OpenStare itself does not use. */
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

  /** ReasoningChain.tsx's non-tool-call reasoning-step marker color, paired beside
   * `var(--color-accent)` for the tool-call case — a real semantic distinction that must survive
   * both themes without collapsing into the accent hue. Read-only for plan 89-08; authored here. */
  reasoningStep: string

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
   * canvas-consumable scalar split — same standing exception as `badgeBg`/`reasoningStep`/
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

  reasoningStep: '#78DC64',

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
  // colors (untouched, still in `c2MapData.ts`'s `CONFIG.ship/plane/ping/beacon`) actually paint.
  landingTrackBlendMode: 'source-over',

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
  reasoningStep: '#3D6B0A',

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
    landBorder: '#5B2A86',
    graticule: 'rgba(255,113,206,0.10)',
    portNode: 'rgba(1,205,254,0.12)',
  },

  landingTrackBlendMode: 'lighter',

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

  reasoningStep: '#B9F8D3',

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
    landBorder: '#D6A6DC',
    graticule: 'rgba(163,19,111,0.08)',
    portNode: 'rgba(11,106,158,0.10)',
  },

  landingTrackBlendMode: 'source-over',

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

  reasoningStep: '#3E6A0B',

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
    landBorder: '#6A1B7A',
    graticule: 'rgba(255,62,138,0.14)',
    portNode: 'rgba(45,226,230,0.16)',
  },

  landingTrackBlendMode: 'lighter',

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

  reasoningStep: '#C6FF6B',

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
    landBorder: '#EBA6BF',
    graticule: 'rgba(179,18,90,0.08)',
    portNode: 'rgba(0,104,122,0.10)',
  },

  landingTrackBlendMode: 'source-over',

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

  reasoningStep: '#3B6A00',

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
