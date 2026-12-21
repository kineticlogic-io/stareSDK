/// <reference types="node" />
// @vitest-environment jsdom
/**
 * looks.test.ts — the gates for looks: standard, vaporwave and vice, each in dark and light.
 *
 * Kept apart from theme.test.ts, which stays the standard look's own (unchanged) gate. Here:
 *   - DRIFT: each look block in global.css matches its chromeTheme.ts object, field for field.
 *   - PARITY: every look block (and both standard reset blocks) declares the same token set, that
 *     set covers every token the light theme overrides, and every `--look-*` hook a rule reads is
 *     declared by all of them (so a nested look can never inherit a stray hook).
 *   - STANDARD IS UNCHANGED: the standard reset blocks repeat `:root` / `[data-theme="light"]`
 *     exactly and leave every hook `initial`.
 *   - CONTRAST: the same WCAG pairings theme.test.ts gates, for all four new palettes, with no
 *     known-gap exemptions.
 *   - NESTING: which block wins for nested data-theme / data-look elements (computed from the
 *     real selectors with Element.matches, specificity and source order).
 *   - MOTION: every rule that animates through a look hook stops under prefers-reduced-motion.
 *   - MAPS (#66): the map palette's parity, place-label contrast, glow strength, and the title
 *     screen's values against the issue's tables.
 */

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { contrastRatio } from '../internal/color.js'
import {
  DARK_THEME,
  LIGHT_THEME,
  LOOK_NAMES,
  LOOK_THEMES,
  MAP_GLOW,
  VAPORWAVE_DARK,
  VAPORWAVE_LIGHT,
  VICE_DARK,
  VICE_LIGHT,
  themeFor,
  type ChromeTheme,
  type LookName,
  type Rgb,
  type ThemeName,
} from './chromeTheme.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const CSS = readFileSync(join(__dirname, 'global.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '')

interface Rule { selectors: string[]; body: string; index: number }

/** Top-level style rules (at-rule bodies such as @keyframes/@media are skipped as a whole). */
function topLevelRules(css: string): Rule[] {
  const rules: Rule[] = []
  let i = 0
  let start = 0
  while (i < css.length) {
    const open = css.indexOf('{', i)
    if (open === -1) break
    const prelude = css.slice(start, open).trim()
    let depth = 1
    let j = open + 1
    while (j < css.length && depth > 0) {
      if (css[j] === '{') depth++
      else if (css[j] === '}') depth--
      j++
    }
    if (!prelude.startsWith('@')) {
      rules.push({ selectors: prelude.split(',').map((s) => s.trim().replace(/\s+/g, ' ')), body: css.slice(open + 1, j - 1), index: rules.length })
    }
    i = j
    start = j
  }
  return rules
}

const RULES = topLevelRules(CSS)

function ruleFor(selector: string): Rule {
  const found = RULES.filter((r) => r.selectors.includes(selector))
  if (found.length !== 1) throw new Error(`expected one rule for ${selector}, found ${found.length}`)
  return found[0]
}

function decls(body: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const raw of body.split(/;(?![^(]*\))/)) {
    const k = raw.indexOf(':')
    if (k === -1) continue
    const prop = raw.slice(0, k).trim()
    if (prop) out.set(prop, raw.slice(k + 1).trim().replace(/\s+/g, ' '))
  }
  return out
}

const norm = (v: string) => v.trim().replace(/\s+/g, ' ')

const BLOCKS: Array<[look: LookName, theme: ThemeName, selector: string]> = LOOK_NAMES.flatMap((look) =>
  (['dark', 'light'] as const).map((theme) => [look, theme, `[data-look="${look}"][data-theme="${theme}"]`] as [LookName, ThemeName, string]),
)
const blockDecls = new Map(BLOCKS.map(([look, theme, sel]) => [`${look}/${theme}`, decls(ruleFor(sel).body)]))
const rootDecls = decls(ruleFor(':root').body)
const lightDecls = decls(ruleFor('[data-theme="light"]').body)

const CSS_MIRRORED_FIELDS: Array<[cssName: string, field: keyof ChromeTheme]> = [
  ['--color-bg-primary', 'colorBgPrimary'],
  ['--color-bg-secondary', 'colorBgSecondary'],
  ['--color-accent', 'colorAccent'],
  ['--color-text-primary', 'colorTextPrimary'],
  ['--color-text-secondary', 'colorTextSecondary'],
  ['--color-destructive', 'colorDestructive'],
  ['--color-glass-bg', 'colorGlassBg'],
  ['--color-glass-border', 'colorGlassBorder'],
  ['--surface-layer-2', 'surfaceLayer2'],
  ['--border-strong', 'borderStrong'],
  ['--text-muted', 'textMuted'],
  ['--text-inverse', 'textInverse'],
  ['--brand-primary-hover', 'brandPrimaryHover'],
  ['--brand-primary-active', 'brandPrimaryActive'],
  ['--brand-subtle', 'brandSubtle'],
  ['--highlight-bg', 'highlightBg'],
  ['--highlight-bg-strong', 'highlightBgStrong'],
  ['--highlight-fg', 'highlightFg'],
  ['--shadow-standard', 'shadowStandard'],
  ['--shadow-deep', 'shadowDeep'],
  ['--status-warning', 'statusWarning'],
  ['--status-success', 'statusSuccess'],
  ['--status-info', 'statusInfo'],
  ['--color-link-hover', 'colorLinkHover'],
]

describe('themeFor / LOOK_THEMES', () => {
  it('themeFor(name) without a look is unchanged: the standard objects', () => {
    expect(themeFor('dark')).toBe(DARK_THEME)
    expect(themeFor('light')).toBe(LIGHT_THEME)
  })

  it.each([
    ['standard', 'dark', DARK_THEME],
    ['standard', 'light', LIGHT_THEME],
    ['vaporwave', 'dark', VAPORWAVE_DARK],
    ['vaporwave', 'light', VAPORWAVE_LIGHT],
    ['vice', 'dark', VICE_DARK],
    ['vice', 'light', VICE_LIGHT],
  ] as const)('themeFor(%s look, %s) resolves its own palette', (look, theme, expected) => {
    expect(themeFor(theme, look)).toBe(expected)
    expect(LOOK_THEMES[look][theme]).toBe(expected)
  })

  it('an unknown look (untyped caller) falls back to standard', () => {
    expect(themeFor('light', 'bogus' as LookName)).toBe(LIGHT_THEME)
  })

  it('each new palette keeps basemapFlavor/blend mode matched to its mode', () => {
    for (const t of [VAPORWAVE_DARK, VICE_DARK]) {
      expect(t.basemapFlavor).toBe('dark')
      expect(t.landingTrackBlendMode).toBe('lighter')
    }
    for (const t of [VAPORWAVE_LIGHT, VICE_LIGHT]) {
      expect(t.basemapFlavor).toBe('light')
      expect(t.landingTrackBlendMode).toBe('source-over')
    }
  })
})

describe('Look drift gate — global.css look blocks vs chromeTheme.ts', () => {
  for (const [look, theme] of BLOCKS) {
    const d = blockDecls.get(`${look}/${theme}`)!
    const obj = themeFor(theme, look)
    it.each(CSS_MIRRORED_FIELDS)(`${look}/${theme}: %s matches .%s`, (cssName, field) => {
      expect(d.get(cssName), `${look}/${theme} is missing ${cssName}`).toBeDefined()
      expect(norm(d.get(cssName)!)).toBe(norm(obj[field] as string))
    })
    it(`${look}/${theme}: color-scheme is ${theme}`, () => {
      expect(d.get('color-scheme')).toBe(theme)
    })
  }

  it("shadowDeep's first rgba() is the drop colour (SideNav's edge tint), never a glow", () => {
    for (const t of [VAPORWAVE_DARK, VAPORWAVE_LIGHT, VICE_DARK, VICE_LIGHT]) {
      const first = /rgba\(([^)]+)\)/.exec(t.shadowDeep)![1].split(',').map(Number)
      expect(first.slice(0, 3)).toEqual(t.spiderfyBoxShadowRgb)
    }
  })
})

describe('Look parity gate', () => {
  const keysOf = (m: Map<string, string>) => [...m.keys()].sort()
  const reference = keysOf(blockDecls.get('standard/dark')!)

  it.each(BLOCKS.map(([l, t]) => `${l}/${t}`))('%s declares exactly the shared look token set', (key) => {
    expect(keysOf(blockDecls.get(key)!)).toEqual(reference)
  })

  it('the shared set covers every token the light theme overrides', () => {
    const missing = [...lightDecls.keys()].filter((k) => !reference.includes(k))
    expect(missing).toEqual([])
  })

  it('every --look-* hook a rule reads is declared by every look block', () => {
    const read = new Set([...CSS.matchAll(/var\((--look-[a-z0-9-]+)/g)].map((m) => m[1]))
    expect(read.size).toBeGreaterThan(10)
    const missing = [...read].filter((h) => !reference.includes(h))
    expect(missing).toEqual([])
  })
})

describe('Standard is unchanged — the reset blocks repeat the standard values', () => {
  const dark = blockDecls.get('standard/dark')!
  const light = blockDecls.get('standard/light')!

  it('standard/dark repeats :root for every token it declares', () => {
    for (const [k, v] of dark) {
      if (k.startsWith('--look-') || k === 'color-scheme') continue
      expect(norm(v), k).toBe(norm(rootDecls.get(k)!))
    }
  })

  it('standard/light repeats [data-theme="light"], and :root for the tokens light leaves alone', () => {
    for (const [k, v] of light) {
      if (k.startsWith('--look-') || k === 'color-scheme') continue
      expect(norm(v), k).toBe(norm(lightDecls.get(k) ?? rootDecls.get(k)!))
    }
  })

  it('both leave every --look-* hook initial (unset, so every var() takes its fallback)', () => {
    for (const d of [dark, light]) {
      for (const [k, v] of d) if (k.startsWith('--look-')) expect(v, k).toBe('initial')
    }
  })

  it(':root and [data-theme="light"] declare no --look-* hook at all', () => {
    expect([...rootDecls.keys()].filter((k) => k.startsWith('--look-'))).toEqual([])
    expect([...lightDecls.keys()].filter((k) => k.startsWith('--look-'))).toEqual([])
  })

  it('no rule outside the look blocks is scoped to a look, except ::selection', () => {
    const scoped = RULES.filter((r) => r.selectors.some((s) => s.includes('[data-look=')))
      .filter((r) => !BLOCKS.some(([, , sel]) => r.selectors.includes(sel)))
    expect(scoped.flatMap((r) => r.selectors).every((s) => s.endsWith('::selection'))).toBe(true)
  })
})

// --- Contrast (the same pairings theme.test.ts gates, with no exemptions) ------------------------

const NEW: Array<[string, ChromeTheme]> = [
  ['vaporwave/dark', VAPORWAVE_DARK],
  ['vaporwave/light', VAPORWAVE_LIGHT],
  ['vice/dark', VICE_DARK],
  ['vice/light', VICE_LIGHT],
]
const TEXT = 4.5
const BORDER = 3

describe('Look contrast gate (WCAG AA)', () => {
  const surfaces = ['colorBgPrimary', 'colorBgSecondary', 'colorGlassBg'] as const
  for (const [name, t] of NEW) {
    for (const role of ['colorTextPrimary', 'colorTextSecondary', 'textMuted', 'colorAccent', 'colorDestructive', 'statusWarning', 'statusSuccess', 'statusInfo'] as const) {
      for (const s of surfaces) {
        it(`${name}: ${role} / ${s} >= ${TEXT}:1`, () => {
          expect(contrastRatio(t[role], t[s])).toBeGreaterThanOrEqual(TEXT)
        })
      }
    }
    it(`${name}: colorTextPrimary / surfaceLayer2 >= ${TEXT}:1`, () => {
      expect(contrastRatio(t.colorTextPrimary, t.surfaceLayer2)).toBeGreaterThanOrEqual(TEXT)
    })
    for (const fill of ['colorAccent', 'brandPrimaryHover', 'brandPrimaryActive', 'colorDestructive'] as const) {
      it(`${name}: textInverse / ${fill} >= ${TEXT}:1`, () => {
        expect(contrastRatio(t.textInverse, t[fill])).toBeGreaterThanOrEqual(TEXT)
      })
    }
    for (const s of ['colorBgPrimary', 'colorBgSecondary'] as const) {
      it(`${name}: borderStrong / ${s} >= ${BORDER}:1`, () => {
        expect(contrastRatio(t.borderStrong, t[s])).toBeGreaterThanOrEqual(BORDER)
      })
      for (const [k, v] of Object.entries(t.badgeBg)) {
        it(`${name}: badgeBg.${k} / ${s} >= ${TEXT}:1 (outline badges use it as text)`, () => {
          expect(contrastRatio(v, t[s])).toBeGreaterThanOrEqual(TEXT)
        })
      }
    }
    for (const [k, v] of Object.entries(t.severityRamp)) {
      for (const s of surfaces) {
        it(`${name}: severityRamp.${k} / ${s} >= ${TEXT}:1`, () => {
          expect(contrastRatio(v, t[s])).toBeGreaterThanOrEqual(TEXT)
        })
      }
      it(`${name}: severityRamp.${k} is not a --status-* value`, () => {
        for (const st of [t.statusWarning, t.statusSuccess, t.statusInfo]) expect(norm(v)).not.toBe(norm(st))
      })
    }
    it(`${name}: colorLinkHover / colorBgPrimary >= ${TEXT}:1`, () => {
      expect(contrastRatio(t.colorLinkHover, t.colorBgPrimary)).toBeGreaterThanOrEqual(TEXT)
    })
  }

  // The look-only hooks that put text on a colour: the focus ring (3:1, a UI boundary) and the
  // selection highlight (text on it, 4.5:1). Read straight from the CSS blocks.
  for (const [look, theme] of BLOCKS.filter(([l]) => l !== 'standard')) {
    const d = blockDecls.get(`${look}/${theme}`)!
    const bg = d.get('--color-bg-primary')!
    it(`${look}/${theme}: --look-focus / bg-primary >= ${BORDER}:1`, () => {
      expect(contrastRatio(d.get('--look-focus')!, bg)).toBeGreaterThanOrEqual(BORDER)
    })
    it(`${look}/${theme}: --look-selection-fg / --look-selection-bg >= ${TEXT}:1`, () => {
      expect(contrastRatio(d.get('--look-selection-fg')!, d.get('--look-selection-bg')!)).toBeGreaterThanOrEqual(TEXT)
    })
    it(`${look}/${theme}: the accent title reads on the vice title bar / glass`, () => {
      const stops = [...(d.get('--look-titlebar-bg') ?? '').matchAll(/#[0-9A-Fa-f]{6}/g)].map((m) => m[0])
      for (const stop of stops) expect(contrastRatio(d.get('--color-accent')!, stop)).toBeGreaterThanOrEqual(TEXT)
    })
  }
})

// --- Nesting: which block wins for an element ------------------------------------------------------

/** Specificity of these attribute/:root/:not selectors: every attribute selector and :root count
 * as one class-level component (they are the only kinds used in the look blocks). */
const specificity = (sel: string) => (sel.match(/\[/g)?.length ?? 0) + (sel.match(/:root/g)?.length ?? 0)

/** The look block (if any) that wins on `el`: highest matching specificity, then source order. */
function winningBlock(el: Element): string | null {
  let best: { key: string; spec: number; index: number } | null = null
  for (const [look, theme, sel] of BLOCKS) {
    const rule = ruleFor(sel)
    for (const s of rule.selectors) {
      if (!el.matches(s)) continue
      const spec = specificity(s)
      if (!best || spec > best.spec || (spec === best.spec && rule.index > best.index)) best = { key: `${look}/${theme}`, spec, index: rule.index }
    }
  }
  return best?.key ?? null
}

/** Builds `<div attrs><div attrs>…` from a list of attribute maps and returns the innermost. */
function nest(...levels: Array<Record<string, string>>): Element {
  const root = document.createElement('div')
  let el: Element = root
  for (const attrs of levels) {
    const child = document.createElement('div')
    for (const [k, v] of Object.entries(attrs)) child.setAttribute(k, v)
    el.appendChild(child)
    el = child
  }
  document.body.appendChild(root)
  return el
}

describe('Look nesting resolution', () => {
  it.each([
    [[{ 'data-look': 'vaporwave', 'data-theme': 'dark' }], 'vaporwave/dark'],
    [[{ 'data-look': 'vice', 'data-theme': 'light' }], 'vice/light'],
    // a nested theme inside a look keeps the look
    [[{ 'data-look': 'vaporwave', 'data-theme': 'light' }, { 'data-theme': 'dark' }], 'vaporwave/dark'],
    [[{ 'data-look': 'vice', 'data-theme': 'dark' }, { 'data-theme': 'light' }], 'vice/light'],
    // a nested look inside a theme keeps the theme
    [[{ 'data-look': 'standard', 'data-theme': 'light' }, { 'data-look': 'vice' }], 'vice/light'],
    [[{ 'data-look': 'vice', 'data-theme': 'dark' }, { 'data-look': 'vaporwave' }], 'vaporwave/dark'],
    // a nested standard region inside a look restores standard
    [[{ 'data-look': 'vice', 'data-theme': 'dark' }, { 'data-look': 'standard' }], 'standard/dark'],
    [[{ 'data-look': 'vaporwave', 'data-theme': 'light' }, { 'data-look': 'standard', 'data-theme': 'dark' }], 'standard/dark'],
    // a nested theme under a plain theme (the pre-look VANTAGE case) stays standard
    [[{ 'data-look': 'standard', 'data-theme': 'light' }, { 'data-theme': 'dark' }], 'standard/dark'],
  ] as const)('%j resolves to %s', (levels, expected) => {
    expect(winningBlock(nest(...(levels as unknown as Array<Record<string, string>>)))).toBe(expected)
  })

  it('an element with no look anywhere above it matches no look block (old pages are untouched)', () => {
    expect(winningBlock(nest({ 'data-theme': 'light' }, { 'data-theme': 'dark' }))).toBeNull()
  })
})

// --- Motion --------------------------------------------------------------------------------------

describe('Look motion gate — every look animation stops under prefers-reduced-motion', () => {
  const reduced = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?\}\s*)\}/g
  const reducedSelectors = new Set(
    [...CSS.matchAll(reduced)].flatMap((m) => topLevelRules(m[1]).filter((r) => /animation:\s*none/.test(r.body)).flatMap((r) => r.selectors)),
  )

  const animated = RULES.filter((r) => {
    const value = decls(r.body).get('animation')
    return value !== undefined && value !== 'none'
  })

  it('finds the look animations', () => {
    expect(animated.length).toBeGreaterThanOrEqual(5)
  })

  it.each(animated.flatMap((r) => r.selectors))('%s is listed in a reduced-motion animation: none rule', (sel) => {
    expect(reducedSelectors.has(sel)).toBe(true)
  })

  it('every hook animation is none in vaporwave (vaporwave stays within the contract)', () => {
    for (const theme of ['dark', 'light']) {
      const d = blockDecls.get(`vaporwave/${theme}`)!
      for (const [k, v] of d) if (k.endsWith('-animation')) expect(v, k).toBe('none')
      expect(d.get('--look-crt-display')).toBe('none')
      expect(d.get('--look-noise-display')).toBe('none')
      expect(d.get('--look-chrome-display')).toBe('none')
    }
  })
})

// --- Maps (#66) ----------------------------------------------------------------------------------

const ALL: Array<[LookName, ThemeName]> = LOOK_NAMES.flatMap((look) => (['dark', 'light'] as const).map((theme) => [look, theme] as [LookName, ThemeName]))
const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb

/** Hue (degrees) and lightness (0–1) of an `[r, g, b]` colour. */
function hueLightness([r, g, b]: Rgb): [number, number] {
  const [R, G, B] = [r / 255, g / 255, b / 255]
  const max = Math.max(R, G, B)
  const min = Math.min(R, G, B)
  const l = (max + min) / 2
  if (max === min) return [0, l]
  const d = max - min
  const h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4
  return [(h * 60 + 360) % 360, l]
}

describe('Map palette parity (#66)', () => {
  const keys = (o: object) => Object.keys(o).sort()
  const reference = DARK_THEME

  it.each(ALL)('%s/%s declares the same appMap, landingTracks and landingBasemap keys as standard/dark', (look, theme) => {
    const t = themeFor(theme, look)
    expect(keys(t.appMap)).toEqual(keys(reference.appMap))
    expect(keys(t.landingTracks)).toEqual(keys(reference.landingTracks))
    expect(keys(t.landingTracks.ship)).toEqual(['head', 'tail'])
    expect(keys(t.landingTracks.plane)).toEqual(['head', 'tail'])
    expect(keys(t.landingBasemap)).toEqual(keys(reference.landingBasemap))
  })

  it.each(ALL)('%s/%s: place labels meet WCAG AA against water and land', (look, theme) => {
    const a = themeFor(theme, look).appMap
    expect(contrastRatio(a.placeLabel, a.water)).toBeGreaterThanOrEqual(TEXT)
    expect(contrastRatio(a.placeLabel, a.land)).toBeGreaterThanOrEqual(TEXT)
  })

  it.each(ALL)('%s/%s: borders and the selection ring stand out from the water (3:1)', (look, theme) => {
    const a = themeFor(theme, look).appMap
    if (look === 'standard') return // standard keeps its pre-#66 quiet borders
    expect(contrastRatio(a.border, a.water)).toBeGreaterThanOrEqual(BORDER)
    expect(contrastRatio(a.selectionRing, a.water)).toBeGreaterThanOrEqual(BORDER)
  })

  it('standard has no glow and no radar sweep, in either theme', () => {
    for (const t of [DARK_THEME, LIGHT_THEME]) {
      expect(t.mapGlow).toBe('none')
      expect(t.landingRadarSweep).toBeNull()
    }
    expect(MAP_GLOW.none).toEqual({ width: 0, blur: 0, opacity: 0 })
  })

  it('the looks glow full on dark and as a softer halo on light', () => {
    for (const t of [VAPORWAVE_DARK, VICE_DARK]) expect(t.mapGlow).toBe('full')
    for (const t of [VAPORWAVE_LIGHT, VICE_LIGHT]) expect(t.mapGlow).toBe('halo')
    expect(MAP_GLOW.halo.opacity).toBeLessThan(MAP_GLOW.full.opacity)
  })

  it('standard appMap is MapView’s pre-#66 basemap (offlineBasemap and colorTextPrimary)', () => {
    for (const t of [DARK_THEME, LIGHT_THEME]) {
      expect(t.appMap.water).toBe(t.offlineBasemap.ocean)
      expect(t.appMap.land).toBe(t.offlineBasemap.landFill)
      expect(t.appMap.landOpacity).toBe(t.offlineBasemap.landFillOpacity)
      expect(t.appMap.border).toBe(t.offlineBasemap.countryBorder)
      expect(t.appMap.selectionRing).toBe(t.colorTextPrimary)
    }
  })

  it('the app maps match the issue’s table (dark variants)', () => {
    expect(VAPORWAVE_DARK.appMap).toMatchObject({
      water: '#12062A', land: '#24103D', roadMinor: '#4A2373', roadMajor: '#FF71CE', border: '#B967FF',
      placeLabel: '#E0BFFF', grid: 'rgba(1,205,254,0.40)', selectionRing: '#FF71CE',
    })
    expect(VICE_DARK.appMap).toMatchObject({
      water: '#07010F', land: '#1A0836', roadMinor: '#5A1868', roadMajor: '#2DE2E6', border: '#FF3E8A',
      placeLabel: '#F5C6FF', grid: 'rgba(255,62,138,0.40)', selectionRing: '#2DE2E6',
    })
  })

  it('a look’s water matches its offlineBasemap.ocean (OpenStare’s pre-paint backdrop)', () => {
    for (const t of [VAPORWAVE_DARK, VAPORWAVE_LIGHT, VICE_DARK, VICE_LIGHT]) expect(t.appMap.water).toBe(t.offlineBasemap.ocean)
  })
})

describe('Title screen (#66)', () => {
  it.each([
    ['vaporwave', 'dark', '#B967FF', 'rgba(255,113,206,0.18)'],
    ['vaporwave', 'light', '#C27BD6', 'rgba(163,19,111,0.12)'],
    ['vice', 'dark', '#FF3E8A', 'rgba(45,226,230,0.20)'],
    ['vice', 'light', '#E0568E', 'rgba(0,150,160,0.14)'],
  ] as const)('%s/%s: landBorder %s and graticule %s', (look, theme, landBorder, graticule) => {
    expect(themeFor(theme, look).landingBasemap).toMatchObject({ landBorder, graticule })
  })

  it('bg, bgCenter, land and portNode are unchanged', () => {
    expect(VAPORWAVE_DARK.landingBasemap).toMatchObject({ bg: '#120720', bgCenter: '#1E0D35', land: '#2A1446', portNode: 'rgba(1,205,254,0.12)' })
    expect(VAPORWAVE_LIGHT.landingBasemap).toMatchObject({ bg: '#FFF1FA', bgCenter: '#FFF9FD', land: '#F3D9EF', portNode: 'rgba(11,106,158,0.10)' })
    expect(VICE_DARK.landingBasemap).toMatchObject({ bg: '#07010F', bgCenter: '#14052E', land: '#1D0A3B', portNode: 'rgba(45,226,230,0.16)' })
    expect(VICE_LIGHT.landingBasemap).toMatchObject({ bg: '#FFF4EA', bgCenter: '#FFFBF6', land: '#FCDDE6', portNode: 'rgba(0,104,122,0.10)' })
  })

  it('standard’s tracks are OpenStare’s c2MapData.ts burnt orange, byte for byte, in both themes', () => {
    for (const t of [DARK_THEME, LIGHT_THEME]) {
      expect(t.landingTracks).toEqual({
        ship: { head: [204, 104, 36], tail: [160, 80, 22] },
        plane: { head: [212, 112, 42], tail: [188, 94, 26] },
        ping: [198, 100, 30],
        beacon: [184, 92, 26],
      })
    }
  })

  it.each([
    ['vaporwave', 'dark', '#FF71CE', '#01CDFE', '#FF71CE', '#01CDFE'],
    ['vaporwave', 'light', '#A3136F', '#0B6A9E', '#A3136F', '#0B6A9E'],
    ['vice', 'dark', '#FF3E8A', '#2DE2E6', '#2DE2E6', '#FF3E8A'],
    ['vice', 'light', '#B3125A', '#00687A', '#00687A', '#B3125A'],
  ] as const)('%s/%s: ships %s, planes %s, pings %s, beacons %s', (look, theme, ship, plane, ping, beacon) => {
    const tr = themeFor(theme, look).landingTracks
    expect(tr.ship.head).toEqual(hex(ship))
    expect(tr.plane.head).toEqual(hex(plane))
    expect(tr.ping).toEqual(hex(ping))
    expect(tr.beacon).toEqual(hex(beacon))
  })

  it.each(ALL)('%s/%s: each tail is its head’s hue, dimmer', (look, theme) => {
    const tr = themeFor(theme, look).landingTracks
    for (const { head, tail } of [tr.ship, tr.plane]) {
      const [hh, hl] = hueLightness(head)
      const [th, tl] = hueLightness(tail)
      const hueGap = Math.min(Math.abs(hh - th), 360 - Math.abs(hh - th))
      expect(hueGap).toBeLessThan(look === 'standard' ? 6 : 2)
      expect(tl).toBeLessThan(hl)
    }
  })

  it('the radar sweep is vice only, one turn in 8s with a 30° wedge', () => {
    expect(VICE_DARK.landingRadarSweep).toEqual({ color: 'rgba(45,226,230,0.07)', periodS: 8, wedgeDeg: 30 })
    expect(VICE_LIGHT.landingRadarSweep).toEqual({ color: 'rgba(0,104,122,0.06)', periodS: 8, wedgeDeg: 30 })
    for (const t of [DARK_THEME, LIGHT_THEME, VAPORWAVE_DARK, VAPORWAVE_LIGHT]) expect(t.landingRadarSweep).toBeNull()
  })
})
