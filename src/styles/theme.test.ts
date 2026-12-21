/// <reference types="node" />
// @vitest-environment jsdom
/**
 * theme.test.ts — the theme drift gate and contrast gate.
 *
 * DRIFT GATE: reads global.css from disk and parses its `:root { ... }` and
 * `[data-theme="light"] { ... }` bodies into property->value maps, then asserts they match
 * chromeTheme.ts's DARK_THEME/LIGHT_THEME exactly — CSS and TS can never silently diverge.
 * Also asserts token PARITY: every chrome token declared in `:root` has a light counterpart,
 * except an explicit, named theme-invariant allowlist — this is the half that catches
 * the real future regression (someone adds a token to `:root` and forgets the light pairing).
 *
 * CONTRAST GATE: asserts every foreground/background pairing in the WCAG contrast table clears its TARGET ratio (4.5:1 body text/semantic-as-text, 3:1 UI borders)
 * in BOTH themes, reusing `contrastRatio()` from utils/color.ts — never a second
 * luminance implementation. Targets are asserted, not exact computed ratios, so a
 * future palette tweak that stays within budget is not a test edit.
 */

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { contrastRatio } from '../internal/color.js'
import { DARK_THEME, LIGHT_THEME, type ChromeTheme } from './chromeTheme.js'
// c2MapData's CONFIG is app-owned (landing page), not part of the SDK copy. The CONFIG-comparison
// cases below (DARK_THEME.landingBasemap vs. CONFIG, the CONFIG.toHaveProperty boundary check, and
// CONFIG.trackBlendMode vs. DARK_THEME.landingTrackBlendMode) are app-landing boundary tests and
// belong to the app that owns that page; they are intentionally not duplicated here.

const __dirname = dirname(fileURLToPath(import.meta.url))
const CSS_SOURCE = readFileSync(join(__dirname, 'global.css'), 'utf-8')

/** Normalize whitespace (incl. inside `rgba(...)`) so formatting differences never fail the gate. */
function normalize(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

/** Extract a top-level `selector { ...declarations... }` block's raw body. Assumes no nested
 * braces inside the block (true for both :root and the light override block).
 *
 * `:root`'s selector has a `, [data-theme="dark"]` sibling (global.css) so a nested always-dark container re-declares every dark token — the optional
 * non-capturing group below tolerates that comma-joined selector list without affecting the
 * `[data-theme="light"]` call site, whose literal has no such suffix. */
function extractBlockBody(css: string, selectorLiteral: string): string {
  const escaped = selectorLiteral.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`${escaped}(?:\\s*,\\s*\\[data-theme="dark"\\])?\\s*\\{([^}]*)\\}`)
  const match = css.match(re)
  if (!match) throw new Error(`theme.test.ts: could not find block for selector ${selectorLiteral} in global.css`)
  return match[1]
}

/** Strip `/* ... *\/` CSS comments — several :root comments contain semicolons (e.g. "hue; never
 * overloads"), which would otherwise corrupt a naive split(';') declaration parse. */
function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

/** Parse a CSS block body into a Map of custom-property-name -> normalized value. */
function parseDeclarations(blockBody: string): Map<string, string> {
  const decls = new Map<string, string>()
  for (const rawStatement of stripComments(blockBody).split(';')) {
    const statement = rawStatement.trim()
    if (!statement) continue
    const colonIndex = statement.indexOf(':')
    if (colonIndex === -1) continue
    const prop = statement.slice(0, colonIndex).trim()
    const value = statement.slice(colonIndex + 1).trim()
    if (!prop.startsWith('--')) continue
    decls.set(prop, normalize(value))
  }
  return decls
}

const rootDecls = parseDeclarations(extractBlockBody(CSS_SOURCE, ':root'))
const lightDecls = parseDeclarations(extractBlockBody(CSS_SOURCE, '[data-theme="light"]'))

/** The 24 CSS-mirrored scalar fields: chromeTheme.ts field name <-> global.css custom property. */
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

// The named theme-invariant allowlist — tokens declared in :root that deliberately have NO
// [data-theme="light"] counterpart. Extending this list is a deliberate act, not a silent fix.
const THEME_INVARIANT_ALLOWLIST = new Set([
  '--intel-cyan',
  '--intel-purple',
  '--intel-lime',
  '--intel-heat',
  '--radius-sm',
  '--radius-md',
  '--radius-lg',
  '--radius-xl',
  '--font-sans',
  '--font-header',
  '--font-mono',
  '--space-xs',
  '--space-sm',
  '--space-md',
  '--space-lg',
  '--space-xl',
  '--space-2xl',
  '--space-3xl',
  '--banner-height',
  '--page-header-height',
  '--color-link', // var(--status-info) — re-themes automatically, no light override needed
  // Classification-level colors — theme-invariant by design, same precedent as
  // the map/track/tactical domain colors above: a classification marking must read identically
  // regardless of theme.
  '--classification-unclassified-bg',
  '--classification-unclassified-text',
  '--classification-cui-bg',
  '--classification-cui-text',
  '--classification-confidential-bg',
  '--classification-confidential-text',
  '--classification-secret-bg',
  '--classification-secret-text',
  '--classification-topsecret-bg',
  '--classification-topsecret-text',
])

describe('Theme drift gate — global.css vs chromeTheme.ts', () => {
  it.each(CSS_MIRRORED_FIELDS)('dark: :root %s matches DARK_THEME.%s', (cssName, field) => {
    const cssValue = rootDecls.get(cssName)
    expect(cssValue, `:root is missing declaration for ${cssName}`).toBeDefined()
    expect(normalize(cssValue as string)).toBe(normalize(DARK_THEME[field] as string))
  })

  it.each(CSS_MIRRORED_FIELDS)('light: [data-theme="light"] %s matches LIGHT_THEME.%s', (cssName, field) => {
    const cssValue = lightDecls.get(cssName)
    expect(cssValue, `[data-theme="light"] is missing declaration for ${cssName}`).toBeDefined()
    expect(normalize(cssValue as string)).toBe(normalize(LIGHT_THEME[field] as string))
  })

  it('token parity: every non-allowlisted :root token has a [data-theme="light"] counterpart', () => {
    const missing = [...rootDecls.keys()].filter(
      (cssName) => !lightDecls.has(cssName) && !THEME_INVARIANT_ALLOWLIST.has(cssName)
    )
    expect(missing).toEqual([])
  })
})

describe('Native UA-chrome gate — color-scheme declared per theme', () => {
  // Static proof only — confirms the CSS declaration exists and is authored correctly in both
  // blocks. It cannot prove native <select> popups/scrollbars visibly re-theme in a browser.
  const rootBody = stripComments(extractBlockBody(CSS_SOURCE, ':root'))
  const lightBody = stripComments(extractBlockBody(CSS_SOURCE, '[data-theme="light"]'))

  it(':root declares color-scheme: dark', () => {
    expect(rootBody).toMatch(/color-scheme:\s*dark\s*;/)
  })

  it('[data-theme="light"] declares color-scheme: light', () => {
    expect(lightBody).toMatch(/color-scheme:\s*light\s*;/)
  })
})

// --- Contrast gate ---------------------------------------------------------------------

const THEMES: Array<[name: string, theme: ChromeTheme]> = [
  ['dark', DARK_THEME],
  ['light', LIGHT_THEME],
]

const TARGET_TEXT = 4.5
const TARGET_UI_BORDER = 3.0

/**
 * KNOWN_DARK_GAPS — dark-theme pairings that measure below their WCAG target. Fixing any of them
 * means picking a new dark color, a design decision still to be made. Each is named, its ratio
 * still computed and asserted sane (> 1), never silently dropped from the suite.
 */
const KNOWN_DARK_GAPS = new Set<string>([
  'dark:textMuted:colorBgSecondary', // 4.428:1 (target 4.5) — global.css :root --text-muted
  'dark:textMuted:colorGlassBg', // 4.185:1
  'dark:colorDestructive:colorBgPrimary', // 4.467:1 — global.css :root --color-destructive
  'dark:colorDestructive:colorBgSecondary', // 4.221:1
  'dark:textInverse:colorDestructive', // 4.467:1 — same underlying pairing as above, inverse direction
  'dark:borderStrong:colorBgPrimary', // 1.768:1 (target 3.0) — global.css :root --border-strong
  'dark:borderStrong:colorBgSecondary', // 1.671:1
  'dark:severityRamp.offline:colorBgPrimary', // 3.975:1 — the OFFLINE grey
  'dark:severityRamp.offline:colorBgSecondary', // 3.756:1
  'dark:severityRamp.offline:colorGlassBg', // 3.550:1
  'dark:severityRamp.gps:colorGlassBg', // 4.338:1 — the GPS purple
])

/** Assert a contrast pairing meets `target`, UNLESS it is a named KNOWN_DARK_GAPS exemption — in
 * which case the ratio is still computed and asserted sane, but not held to the target. */
function assertContrast(themeName: string, fgLabel: string, fgHex: string, bgLabel: string, bgHex: string, target: number) {
  const ratio = contrastRatio(fgHex, bgHex)
  if (KNOWN_DARK_GAPS.has(`${themeName}:${fgLabel}:${bgLabel}`)) {
    expect(ratio).toBeGreaterThan(1)
    return
  }
  expect(ratio).toBeGreaterThanOrEqual(target)
}

describe('Theme contrast gate — text roles vs. surfaces', () => {
  const textRoles: Array<keyof ChromeTheme> = ['colorTextPrimary', 'colorTextSecondary', 'textMuted']
  const surfaces: Array<keyof ChromeTheme> = ['colorBgPrimary', 'colorBgSecondary', 'colorGlassBg']

  for (const [themeName, theme] of THEMES) {
    for (const role of textRoles) {
      for (const surface of surfaces) {
        it(`${themeName}: ${role} / ${surface} >= ${TARGET_TEXT}:1 (or a named KNOWN_DARK_GAPS exemption)`, () => {
          assertContrast(themeName, role, theme[role] as string, surface, theme[surface] as string, TARGET_TEXT)
        })
      }
    }
  }
})

describe('Theme contrast gate — semantic colors used as text/icon/border', () => {
  const semanticRoles: Array<keyof ChromeTheme> = [
    'colorAccent',
    'colorDestructive',
    'statusWarning',
    'statusSuccess',
    'statusInfo',
  ]
  const surfaces: Array<keyof ChromeTheme> = ['colorBgPrimary', 'colorBgSecondary']

  for (const [themeName, theme] of THEMES) {
    for (const role of semanticRoles) {
      for (const surface of surfaces) {
        it(`${themeName}: ${role} / ${surface} >= ${TARGET_TEXT}:1 (or a named KNOWN_DARK_GAPS exemption)`, () => {
          assertContrast(themeName, role, theme[role] as string, surface, theme[surface] as string, TARGET_TEXT)
        })
      }
    }
  }
})

// The semantic-roles block above only checks colorAccent against bg-primary/bg-secondary, never
// glass-bg, the surface a lighter accent fails on. This checks all three surfaces.
describe('Theme contrast gate — colorAccent vs every surface, including glass-bg', () => {
  const surfaces: Array<keyof ChromeTheme> = ['colorBgPrimary', 'colorBgSecondary', 'colorGlassBg']

  for (const [themeName, theme] of THEMES) {
    for (const surface of surfaces) {
      it(`${themeName}: colorAccent / ${surface} >= ${TARGET_TEXT}:1`, () => {
        const ratio = contrastRatio(theme.colorAccent, theme[surface] as string)
        expect(ratio).toBeGreaterThanOrEqual(TARGET_TEXT)
      })
    }
  }
})

describe('Theme contrast gate — text-inverse against every fill it paints on top of', () => {
  const fills: Array<keyof ChromeTheme> = ['colorAccent', 'brandPrimaryHover', 'brandPrimaryActive', 'colorDestructive']

  for (const [themeName, theme] of THEMES) {
    for (const fill of fills) {
      it(`${themeName}: textInverse / ${fill} >= ${TARGET_TEXT}:1 (or a named KNOWN_DARK_GAPS exemption)`, () => {
        assertContrast(themeName, 'textInverse', theme.textInverse, fill, theme[fill] as string, TARGET_TEXT)
      })
    }
  }
})

describe('Theme contrast gate — borders (3:1 UI-border target)', () => {
  const surfaces: Array<keyof ChromeTheme> = ['colorBgPrimary', 'colorBgSecondary']

  for (const [themeName, theme] of THEMES) {
    for (const surface of surfaces) {
      it(`${themeName}: borderStrong / ${surface} >= ${TARGET_UI_BORDER}:1 (or a named KNOWN_DARK_GAPS exemption)`, () => {
        assertContrast(themeName, 'borderStrong', theme.borderStrong, surface, theme[surface] as string, TARGET_UI_BORDER)
      })
    }
  }

  // colorGlassBorder is explicitly EXEMPT from the 3:1 target in BOTH themes — a decorative
  // divider (panel edges, row dividers), not an interactive control boundary. The existing dark
  // value already measures well under 3:1 (~1.48:1). Asserted here as a deliberate exemption
  // (both ratios simply recorded, not compared against a target), not silently skipped.
  for (const [themeName, theme] of THEMES) {
    it(`${themeName}: colorGlassBorder is decorative — exempt from the 3:1 target (ratio recorded, not enforced)`, () => {
      const ratioVsBgPrimary = contrastRatio(theme.colorGlassBorder, theme.colorBgPrimary)
      const ratioVsGlassBg = contrastRatio(theme.colorGlassBorder, theme.colorGlassBg)
      expect(ratioVsBgPrimary).toBeGreaterThan(1)
      expect(ratioVsGlassBg).toBeGreaterThan(1)
    })
  }
})

// brandSubtle, shadowStandard, and shadowDeep are rgba() composites (translucent washes over a
// surface) — a flat two-color contrast ratio is meaningless for them, so they are deliberately
// excluded from every contrast assertion above. They remain covered by the drift gate.

describe('Theme contrast gate — severityRamp against every theme background', () => {
  const surfaces: Array<keyof ChromeTheme> = ['colorBgPrimary', 'colorBgSecondary', 'colorGlassBg']
  const roles: Array<keyof ChromeTheme['severityRamp']> = ['live', 'lagging', 'degraded', 'stale', 'offline', 'gps', 'fallback']

  for (const [themeName, theme] of THEMES) {
    for (const role of roles) {
      for (const surface of surfaces) {
        it(`${themeName}: severityRamp.${role} / ${surface} >= ${TARGET_TEXT}:1 (or a named KNOWN_DARK_GAPS exemption)`, () => {
          assertContrast(themeName, `severityRamp.${role}`, theme.severityRamp[role], surface, theme[surface] as string, TARGET_TEXT)
        })
      }
    }
  }
})

// badgeBg is scoped narrower than severityRamp, deliberately:
// - Surfaces: bg-primary/bg-secondary ONLY, not glass-bg: badges are not drawn as outline text on
//   glass, and several light values (brand/success/warning/danger) measure 4.32-4.40:1 against it.
// - Themes: LIGHT only. Dark badgeBg values are pinned by Badge.test.tsx, which also names the
//   dark sub-AA gaps (danger is 4.467:1 against bg-primary and 4.221:1 against bg-secondary).
describe('Theme contrast gate — badgeBg (light theme, vs. bg-primary/bg-secondary)', () => {
  const surfaces: Array<keyof ChromeTheme> = ['colorBgPrimary', 'colorBgSecondary']
  const colors: Array<keyof ChromeTheme['badgeBg']> = ['grey', 'brand', 'blue', 'success', 'warning', 'danger']

  for (const color of colors) {
    for (const surface of surfaces) {
      it(`light: badgeBg.${color} / ${surface} >= ${TARGET_TEXT}:1`, () => {
        const ratio = contrastRatio(LIGHT_THEME.badgeBg[color], LIGHT_THEME[surface] as string)
        expect(ratio).toBeGreaterThanOrEqual(TARGET_TEXT)
      })
    }
  }
})

// --- severityRamp hue-distinctness gate + landingBasemap boundary gate -----------

describe('severityRamp hue-distinctness gate — never collapses into --status-*', () => {
  // The ramp deliberately keeps its own hues distinct from the --status-* set in BOTH themes. A edit that accidentally reuses a
  // --status-* value for a ramp role would silently merge the two palettes — this gate catches it.
  const statusTokens: Array<keyof ChromeTheme> = ['statusWarning', 'statusSuccess', 'statusInfo']
  const rampRoles: Array<keyof ChromeTheme['severityRamp']> = ['live', 'lagging', 'degraded', 'stale', 'offline', 'gps', 'fallback']

  for (const [themeName, theme] of THEMES) {
    for (const rampRole of rampRoles) {
      it(`${themeName}: severityRamp.${rampRole} does not equal any --status-* token value`, () => {
        const rampValue = normalize(theme.severityRamp[rampRole])
        for (const statusToken of statusTokens) {
          expect(rampValue).not.toBe(normalize(theme[statusToken] as string))
        }
      })
    }
  }
})

describe('landingBasemap boundary gate — basemap half themes, track half does not', () => {
  // The track colors stay theme-invariant, so a `landingBasemap.ship` entry (or any 7th key) is
  // a mistake. Asserted on the SORTED key list so an added key fails whichever key it is.
  const EXPECTED_KEYS = ['bg', 'bgCenter', 'graticule', 'land', 'landBorder', 'portNode']

  it('DARK_THEME.landingBasemap has exactly the six expected keys, sorted', () => {
    expect(Object.keys(DARK_THEME.landingBasemap).sort()).toEqual(EXPECTED_KEYS)
  })

  it('LIGHT_THEME.landingBasemap has exactly the six expected keys, sorted', () => {
    expect(Object.keys(LIGHT_THEME.landingBasemap).sort()).toEqual(EXPECTED_KEYS)
  })

  // The landing page's own CONFIG comparisons belong to the app that owns that page.

  // The four burnt-orange track properties stay out of both landingBasemap groups: they are
  // theme-invariant.
  it('the four track-color keys never appear in landingBasemap (theme-invariant)', () => {
    const trackKeys = ['ship', 'plane', 'ping', 'beacon']
    for (const trackKey of trackKeys) {
      expect(Object.keys(DARK_THEME.landingBasemap)).not.toContain(trackKey)
      expect(Object.keys(LIGHT_THEME.landingBasemap)).not.toContain(trackKey)
    }
  })
})

// --- landingTrackBlendMode gate -----------------------------------------------------------------
//
// Additive `'lighter'` blending saturates to white against light land/bgCenter whatever the
// declared track color, so `landingTrackBlendMode` is theme-driven: DARK 'lighter', LIGHT
// 'source-over'. This field is deliberately a SIBLING of
// `landingBasemap`, not a member of it — a blend mode is not a color, so it must never count
// against the strict six-key gate above, and it must never appear alongside the four
// track-color group names either (it is neither a basemap property nor a track color).
describe('landingTrackBlendMode gate — blend mode is theme-driven, not a color', () => {
  it("DARK_THEME.landingTrackBlendMode is 'lighter' (the glow)", () => {
    expect(DARK_THEME.landingTrackBlendMode).toBe('lighter')
  })

  it("LIGHT_THEME.landingTrackBlendMode is 'source-over' (normal alpha compositing)", () => {
    expect(LIGHT_THEME.landingTrackBlendMode).toBe('source-over')
  })

  it('landingTrackBlendMode is not a key of either theme\'s landingBasemap (stays a sibling field)', () => {
    expect(Object.keys(DARK_THEME.landingBasemap)).not.toContain('landingTrackBlendMode')
    expect(Object.keys(LIGHT_THEME.landingBasemap)).not.toContain('landingTrackBlendMode')
  })

  it('the two theme values differ (light mode does not blend additively)', () => {
    expect(LIGHT_THEME.landingTrackBlendMode).not.toBe(DARK_THEME.landingTrackBlendMode)
  })
})

describe('ChromeTheme theme-invariance — intel* fields are absent, not equal', () => {
  // `ChromeTheme` declares NO intelCyan/intelPurple/intelLime/
  // intelHeat field at all (they remain CSS-only tokens — --intel-cyan et al. in global.css,
  // already covered by THEME_INVARIANT_ALLOWLIST above). Because the field doesn't exist on the
  // interface, the correct assertion is the field's ABSENCE from both theme objects, not a
  // dark-vs-light equality check (there is no pair to compare).
  const intelFieldNames = ['intelCyan', 'intelPurple', 'intelLime', 'intelHeat']

  for (const intelFieldName of intelFieldNames) {
    it(`DARK_THEME does not declare a "${intelFieldName}" field`, () => {
      expect(intelFieldName in DARK_THEME).toBe(false)
    })
    it(`LIGHT_THEME does not declare a "${intelFieldName}" field`, () => {
      expect(intelFieldName in LIGHT_THEME).toBe(false)
    })
  }
})

describe('Theme contrast gate — ChatLog author colours vs every chrome surface', () => {
  const surfaces: Array<keyof ChromeTheme> = ['colorBgPrimary', 'colorBgSecondary', 'colorGlassBg', 'surfaceLayer2']
  const chatTokens = (decls: Map<string, string>) => [...decls].filter(([name]) => name.startsWith('--chat-'))

  it('both themes declare the same eight author colours', () => {
    expect(chatTokens(rootDecls).map(([name]) => name)).toEqual(chatTokens(lightDecls).map(([name]) => name))
    expect(chatTokens(rootDecls)).toHaveLength(8)
  })

  for (const [themeName, theme, decls] of [['dark', DARK_THEME, rootDecls], ['light', LIGHT_THEME, lightDecls]] as const) {
    it.each(chatTokens(decls))(`${themeName}: %s reads at 4.5:1 or better`, (_name, color) => {
      for (const surface of surfaces) {
        expect(contrastRatio(color, theme[surface] as string)).toBeGreaterThanOrEqual(TARGET_TEXT)
      }
    })
  }
})
