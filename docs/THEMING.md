# Theming

## Looks

A **look** is a whole visual style, chosen separately from the dark/light
theme. Every look has its own dark and light palette:

| Look | What it is | Design contract |
|---|---|---|
| `standard` (default) | The default stareSDK look. | Follows it. |
| `vaporwave` | Indigo night or pastel sky, hot pink, cyan and mint neon, a sunset gradient, a sliced sun over a perspective grid, glowing glass panels. | Follows it. |
| `vice` | Vaporwave turned all the way up: an animated grid, CRT scanlines and grain, RGB-split titles, Win95 window chrome, ＦＵＬＬＷＩＤＴＨ text. | **Exempt** ([§9](../DESIGN-CONTRACT.md#9-looks)). |

**[PLAZA OPS](https://kineticlogic-io.github.io/stareSDK/vaporwave/)** is the test website for
looks: the night-security console of the Evergreen Galleria, an imaginary 1983 mall, built only
from stareSDK components, with a
look picker and the dark/light toggle in its header. `?look=` and `?theme=` in its URL force a
combination, and `#floor?state=loading` (or `empty`, `error`) forces every panel's state. Its
source is `demo/vaporwave/`; run it with `npm run demo:vaporwave` and rebuild `docs/vaporwave/`
with `npm run demo:vaporwave:build`.

Looks are opt-in: an app that never sets one renders in `standard`.

```tsx
const { theme, commitTheme, look, setLook, commitLook } = useTheme()
commitLook('vaporwave') // paints <html data-look="vaporwave"> and saves it under the `look` key
```

- `look` / `setLook` / `commitLook` work like `theme` / `setTheme` / `commitTheme`: `setLook`
  previews, `commitLook` also persists. The stored value is checked against the exact allowlist
  (`standard` | `vaporwave` | `vice`) and falls back to `standard`.
- `ThemeProvider` paints `<html data-look="…" data-theme="…">`. To paint the look before React
  mounts, add it to your pre-paint script:
  `var l = localStorage.getItem('look'); if (l === 'vaporwave' || l === 'vice') document.documentElement.dataset.look = l`.
- **The scene.** Looks draw a sky, sun and grid behind the page. Paint your page root with
  `background: var(--look-page-bg, var(--color-bg-primary))` (as the design contract's page
  anatomy does) to let it show through; with a plain `--color-bg-primary` root the look still
  applies, just without the scene.
- **Fonts** are named, never fetched. Load them yourself for the full look (they fall back to the
  standard faces): Audiowide and Share Tech Mono for `vaporwave` and `vice`, plus Monoton for
  `vice` wordmarks (`--font-header`).
- **JS render paths** resolve a look's palette with `themeFor(theme, look)`. The palettes are
  `VAPORWAVE_DARK`, `VAPORWAVE_LIGHT`, `VICE_DARK` and `VICE_LIGHT`, and `LOOK_THEMES[look][theme]`
  holds all six; `LookName` and `LOOK_NAMES` list the looks.
- **`Aesthetic`** renders text that turns fullwidth, with an optional katakana `tagline`, in `vice`
  only. In the other looks it renders the plain text, so it is safe to leave in place. Screen
  readers always get the plain text.
- **Maps** follow the look; their data colors do not. `chromeTheme`'s `appMap`
  holds each look's map colors (water, land, minor and major roads, borders, place labels, the
  coordinate grid and the selection ring) and `mapGlow` how strongly lines glow (`none` in
  `standard`, `full` on a look's dark theme, `halo` on its light theme; `MAP_GLOW` gives the
  width, blur and opacity). `MapView` uses them by itself. The title screen's palette has
  `landingTracks` (ship, plane, ping and beacon colors; `standard` is burnt
  orange) and `landingRadarSweep` (vice only; never drawn under reduced motion). A map container
  opts out of vice's scanlines and flicker, keeping the grain, with `useCrtOptOut(ref)` (or
  `optOutOfCrt(element)` outside React): it cuts the map out of the CRT layer with a mask, so it
  never rises above modals, popovers or toasts. `MapView` opts out by itself.
- **Nesting.** Like `data-theme`, an element can carry its own `data-look` (and/or `data-theme`).
  The nearest attribute wins, one level deep; for deeper mixed nesting, put both attributes on the
  element.
- **Reduced motion.** Every `vice` animation stops under `prefers-reduced-motion`. `vaporwave`
  has no decorative motion at all.

How it works, for component authors: a look only sets tokens. Every effect a component shows is
read through a `--look-*` hook with the component's standard value as the fallback (e.g.
`background: var(--look-glass-bg, var(--color-glass-bg))`), and `standard` leaves every hook
unset. A new component that wants a look effect reads a hook the same way; it never targets a
`[data-look]` selector. `looks.test.ts` gates each look's tokens against `chromeTheme.ts`, its
WCAG contrast, the nesting rules and reduced motion.

## Design tokens

Chrome colors come from two places, matched to where they need to be read:

- **CSS / inline `style={{}}`** — via `var(--token-name)`, resolved from `:root` (dark, the
  default) and `[data-theme="light"]` (light) in `styles.css`, and for the other [looks](#looks)
  from their `[data-look="…"][data-theme="…"]` blocks.
- **JS / Canvas / non-DOM render paths** that cannot read CSS custom properties — via
  `chromeTheme.ts`'s `DARK_THEME` / `LIGHT_THEME` objects, or `themeFor(name, look?)` to resolve
  any theme and look by name. Never call `getComputedStyle` from a render path to recover a token value; use the JS
  theme objects instead.

The eight canonical token roles are `--color-bg-primary`, `--color-bg-secondary`,
`--color-accent`, `--color-text-primary`, `--color-text-secondary`, `--color-destructive`,
`--color-glass-bg`, and `--color-glass-border`. Beyond that canonical set, every other
stareSDK token in `styles.css` is itself canonical with no duplicate alias — `--brand-subtle`,
`--brand-primary-hover`, `--brand-primary-active`, the `--highlight-bg`/`--highlight-bg-strong`/
`--highlight-fg` set (the opaque lift behind selected, highlighted and on states), the `--status-warning`/`--status-success`/
`--status-info` set, the `--intel-cyan`/`--intel-purple`/`--intel-lime`/`--intel-heat` set, the
eight `ChatLog` author colors (`--chat-amber` … `--chat-pink`, themed, 4.5:1 on every surface),
`--surface-layer-2`, `--border-strong`, `--text-muted`, `--text-inverse`, `--color-link`, plus the
shadow/radius/font/spacing scales. Always reference a token by `var(--token-name)` or its
`chromeTheme.ts` field — never hardcode a color or font literal in a consuming app's own styling
of these components.

Map feature, track, tactical and data-viz colors belong to your app and should stay the same in
every theme; this package covers only UI chrome. The basemap under them is chrome and does follow the look and theme
(`appMap`); the title screen's ambient tracks are the one track exception
(`landingTracks`).

## Icons

Every icon rendered by a `staresdk` component comes from `react-icons/tb` (Tabler).
Consumers building around `staresdk` components should use
`react-icons/tb` for any additional icon needs to keep a visually consistent icon set; no other
`react-icons/*` set, icon library, or Unicode glyph/emoji is used as an affordance icon anywhere in
this package.

## Raw color values

The files that write the palette values themselves are exempt from the color-literal gate; the
list and its reasons are in [ADR 0001](decisions/0001-design-tokens-and-palette-sources.md).
Two of those values matter to apps that style around this package:

- **`badgeTokens.ts`'s `BADGE_BG`** — a per-theme map (`Record<'dark' | 'light',
  Record<BadgeColor, string>>`) of raw hex values. `Badge.tsx`'s `contrastText()` parses these as
  WCAG luminance numbers; a `var()` string would parse as `NaN`. It is the standard look's map;
  the other looks carry theirs as `themeFor(theme, look).badgeBg`.
- **`chromeTheme.ts`'s `severityRamp`** — the shared status-severity ramp (`live`/`lagging`/
  `degraded`/`stale`/`offline`/`gps`/`fallback`) used by topology/map/HUD-style consumers. It
  deliberately keeps its own hues distinct from the `--status-*` token set.
