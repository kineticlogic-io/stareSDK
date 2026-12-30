# @kineticlogic/staresdk

The stareSDK Design System for mission applications: React UI components, theming and design
tokens for mission and geospatial apps. It powers the interfaces of
[OpenStare](https://github.com/kineticlogic-io/OpenStare) and
[OpenTrack](https://github.com/kineticlogic-io/OpenTrack). It ships the components,
`ThemeProvider`/`useTheme` (dark and light), the `chromeTheme.ts` token set, and optional map, graph,
chart and code-editor views.

Components take their data as props. Routing, data fetching and app state stay in your app.

**[Component guide](https://kineticlogic-io.github.io/stareSDK/)**: every component running live, the
colour tokens for both themes, and the code for each example. Its source is `docs/src/`; rebuild it
with `npm run docs`.

## Install

```sh
npm install @kineticlogic/staresdk react react-dom react-icons framer-motion react-markdown remark-gfm \
  mdast-util-find-and-replace @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

The optional views need their own peer dependencies, installed only if you use them:

| Entry point | Install |
|---|---|
| `@kineticlogic/staresdk/map-view` | `maplibre-gl` |
| `@kineticlogic/staresdk/graph-view` | `@deck.gl/core @deck.gl/layers d3-force @dagrejs/dagre` |
| `@kineticlogic/staresdk/flow-canvas` | `@xyflow/react` |
| `@kineticlogic/staresdk/chart` | `uplot` |
| `@kineticlogic/staresdk/code-editor` | `@codemirror/*` and `@lezer/highlight` |
| `@kineticlogic/staresdk/windows` | `dockview-react` |
| Mermaid diagrams (`MDText`, `MermaidDiagram`) | `mermaid d3-zoom d3-selection` |

## Usage

Import the stylesheet once at your application's entry point, wrap your tree in `ThemeProvider`
(and `ToastProvider` if you use `Toast`/`useToast`), then import components by name:

```tsx
import '@kineticlogic/staresdk/styles.css'
import { ThemeProvider, ToastProvider, Button, Modal, useTheme } from '@kineticlogic/staresdk'

function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <YourApp />
      </ToastProvider>
    </ThemeProvider>
  )
}
```

`ThemeProvider` resolves the active theme (`'dark'` | `'light'`, default `'dark'`) onto
`<html data-theme="dark"|"light">` and exposes it via `useTheme()`. Every component in this
package reads its colors from the `--color-*`/`--surface-*`/`--status-*` custom properties defined
in `styles.css`, so once the stylesheet and provider are mounted, components theme correctly with
no further wiring.

## Looks

Added in 0.2.52 (#52). A **look** is a whole visual style, chosen separately from the dark/light
theme. Every look has its own dark and light palette:

| Look | What it is | Design contract |
|---|---|---|
| `standard` (default) | The original stareSDK look: what every app has always had. | Follows it. |
| `vaporwave` | Indigo night or pastel sky, hot pink, cyan and mint neon, a sunset gradient, a sliced sun over a perspective grid, glowing glass panels. | Follows it. |
| `vice` | Vaporwave turned all the way up: an animated grid, CRT scanlines and grain, RGB-split titles, Win95 window chrome, ＦＵＬＬＷＩＤＴＨ text. | **Exempt** ([§9](DESIGN-CONTRACT.md#9-looks)). |

**[PLAZA OPS](https://kineticlogic-io.github.io/stareSDK/vaporwave/)** is the test website for
looks: the night-security console of the Evergreen Galleria, an imaginary 1983 mall, built only
from stareSDK components, with a
look picker and the dark/light toggle in its header. `?look=` and `?theme=` in its URL force a
combination, and `#floor?state=loading` (or `empty`, `error`) forces every panel's state. Its
source is `demo/vaporwave/`; run it with `npm run demo:vaporwave` and rebuild `docs/vaporwave/`
with `npm run demo:vaporwave:build`.

Nothing changes unless you opt in. `theme`, `data-theme`, the `theme` storage key and
`themeFor(name)` all mean exactly what they did; an app that never sets a look renders exactly as
before.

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
- **JS render paths** resolve a look's palette with `themeFor(theme, look)`. The new objects are
  `VAPORWAVE_DARK`, `VAPORWAVE_LIGHT`, `VICE_DARK` and `VICE_LIGHT`, and `LOOK_THEMES[look][theme]`
  holds all six; `LookName` and `LOOK_NAMES` list the looks.
- **`Aesthetic`** renders text that turns fullwidth, with an optional katakana `tagline`, in `vice`
  only. In the other looks it renders the plain text, so it is safe to leave in place. Screen
  readers always get the plain text.
- **Maps** (0.2.62, #66) follow the look; their data colours do not. `chromeTheme`'s `appMap`
  holds each look's map colours (water, land, minor and major roads, borders, place labels, the
  coordinate grid and the selection ring) and `mapGlow` how strongly lines glow (`none` in
  `standard`, `full` on a look's dark theme, `halo` on its light theme; `MAP_GLOW` gives the
  width, blur and opacity). `MapView` uses them by itself. The title screen's palette has
  `landingTracks` (ship, plane, ping and beacon colours; `standard` keeps OpenStare's burnt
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

## Design contract

[`DESIGN-CONTRACT.md`](DESIGN-CONTRACT.md) is how an app built on `staresdk` is laid out and which
component to use for what: the page anatomy (`PageHeader`, a `Tabs` bar, stacked
`CollapsiblePanel`s, detail in a `SideNav`), the typography and colour rules, and the loading,
empty and error states every view must handle. Read it before building a page.

## Page structure components

Added 2026-09-25 from OpenStare's own shell (first consumer: OpenTrack):

- `MDText` — Markdown (GitHub-flavoured, no raw HTML) in one of three prose skins (`wiki`,
  `chat`, `tool`). Tables keep whole words and scroll sideways when too wide; links use the link
  colour. `streaming` closes unfinished bold, italics, inline code and links (remend) while a
  message is still arriving. Each ```mermaid fence renders as a `MermaidDiagram`.
- `MermaidDiagram` — one Mermaid diagram in a pan-and-zoom view (drag, ctrl/cmd + wheel or pinch,
  and zoom in, zoom out and fit buttons). It opens at a legible size; charts (pie, xychart) take
  the same series colours as `TimeSeriesChart`. `renderError` replaces the default inline error.
- `CollapsibleSectionHeader` — the 32px header row of a collapsible section inside a panel:
  chevron, uppercase label, optional `trailing` controls beside (never inside) the toggle. The
  caller owns `expanded` and the content.
- `ContentListFrame` — a searchable content list's page: search box and toolbar, facet rail, the
  list's loading, error, empty and no-match states, and pagination. With `contentListLayout`'s
  `GRID_COLUMNS` / `GRID_GAP` for a card grid of fixed-size cards. The app passes its page sizes
  and result window.
- `HeaderIconButton` — the page header's square icon button that opens a popover (an app
  launcher, notifications), at the shared header-control height. Built on `ToolbarButton`.
- `ToolbarButton`, `ToolbarChip`, `Toolbar` — the one button for page headers and toolbar rows
  (size `header` 34px glass, or `row` 24px ghost; `pressed`, `menu`, `iconOnly`), an open tool's
  chip with a close button, and the 32px row under the header that holds them (0.2.70).
- `KebabMenu` — a ⋮ actions menu: a ghost icon button and an anchored `Popover` menu whose items
  the caller renders. Clicks never reach the surrounding row; open state is its own or the
  caller's.
- `PageHeader` — the glass page title bar. A portable version of OpenStare's: same bar, grid and
  title styling, rendered in place, with the home button, clock badges, assistant and user chip
  as optional `leading` / `center` / `actions` slots.
- `CollapsiblePanel` — the titled, collapsible section every page is built from (copied from
  OpenStare's `components/hud`). stareSDK adds `titleActions` (after the title) and `actions`
  (right-aligned) slots in the title row for the panel's own compact controls, such as a table's
  search and filters; clicks there never toggle the panel.
- `SideNav` with `DockProvider` / `useDock` — the drawer for detail views, docked left or right,
  resizable, stacking with other drawers and reserving page width through `--assistant-width` /
  `--dock-left-width` (copied from OpenStare's `components/ui` and `context`). `SideNav` must be
  rendered inside a `DockProvider`. `--sidenav-top-offset` (a `Toolbar` row under the header,
  0.2.70) and `--sidenav-bottom-offset` keep it clear of page bars.
- `Tabs` gained `variant="bar"` (the AdminPage tab bar under the header) and now follows
  OpenStare's tab typography: uppercase, `0.08em`, accent for the selected tab.

## Data and navigation components

Added 2026-09-25 (first consumer: OpenTrack), compact by default and neutral per OpenStare's table
and token rules:

- `Popover` (0.2.12) — an anchored, portaled floating panel (kebab menus, pickers): flips and clamps to the
  viewport, stays clear of the classification banners, closes on Escape / outside press / anchor scroll;
  since 0.2.13 `maxHeight` caps its height; since 0.2.14 it is placed by its rendered width (kept on
  screen; `align="end"` lines up with the anchor's right edge) and a press inside anything its
  children portal (e.g. a colour picker) does not close it. Since 0.2.73 `Popover`, `Flyout` and
  `ColorPicker` opened inside a `Modal` stack above it, and Escape closes only them.
- `Button` `floating` (0.2.61) — for a button over scrolling content or a map: a transparent
  variant gets a solid glass fill and border, every variant the standard shadow; hover turns the
  border to the accent, a press nudges it down, keyboard focus draws the accent ring.
- `Checkbox` (0.2.12) — a themed real checkbox with label, indeterminate and disabled states.
- `RadioGroup` (0.2.15) — one choice from a short visible list: real radios in a `radiogroup` (one
  tab stop, arrow keys move and choose), options with `description`/`disabled`, vertical or
  horizontal, accent-tinted, tokens only.
- `ButtonPalettePopover` (0.2.15) — the flyout a `ButtonPalette` button opens: rendered in place
  beside its trigger (`side` right/left/top/bottom, flips when there is no room; `align`
  start/center/end, or lined up with another element via `alignTo`), kept clear of the
  classification banners and inside any ancestor that clips its overflow, glass surface, closes on Escape and
  outside press (`closeOnOutsideClick={false}` keeps a drawing tool open), optional `title`,
  `autoFocus`, focus back to the trigger on close, `panelRef`, optional `isolatePointer` over a canvas. Separate from `Popover`, which hangs
  menus and pickers below a control.
- `ContextMenu` / `ContextMenuItem` — right-click menu shell; since 0.2.11 keyboard-operable
  (focus on open, arrows/Home/End, Enter/Space, Escape/Tab close, focus returns to the opener);
  since 0.2.16 `size="sm"` is the compact menu (10px text, tight rows, as wide as its content).
- `InfoTip` — an ⓘ beside a label whose bubble explains it (hover or focus, above a `Modal`); since
  0.2.19 `interactive` lets the bubble hold links: it stays open as the pointer moves in, a click
  pins it, Escape or a press outside closes it.
- `Tree` — collapsible tree in `none`/`single`/`multi` selection modes; since 0.2.17 a node's
  `description` shows in a `Tooltip` while its row is hovered or focused (`aria-describedby`). Since
  0.3.4 a node may carry a symbol (`icon`), a quiet `note`, an eye (`shown`, reported through
  `onShownChange`) and a kebab (`menu`), and `variant="contents"` is the contents list of a map or
  a graph.
- `KeyValueTree` (0.2.34) — a read-only, collapsible tree of `key: value` rows for structured
  metadata (file headers, decoded telemetry): caller-owned expansion, an optional interpreted
  reading shown before the raw value, muted absent values, long payloads in a bounded monospace
  block, `heading` rows that caption a group, `table` rows that expand to a neutral table (bands,
  assets), rows that expand to caller-rendered content, a per-value copy button (hover or focus,
  copies the raw value), query highlighting, and an indent cap. Its helpers —
  `filterKeyValueTree` (prunes to matches, returns the ancestors to expand),
  `keyValueMatchRanges` and `jsonToKeyValueNodes` — are exported too. Since 0.2.35 its copy
  button matches the VANTAGE inspector's ("Copy value", 14px icons, an accent check, "Copied" /
  "Couldn't copy" announced politely, revealed on row hover or focus).
- `DataTable` — sortable columns (stable, nulls last), optional row selection with keyboard
  activation, sticky header and row virtualisation when `maxHeight` is set. Header chrome follows
  the neutral-table rule (weight, uppercase, letter-spacing, bottom border; no fill, no colour).
  Since 0.2.5 it also takes `manualSort` (caller-ordered rows, e.g. sorted server-side), per-column
  `sortable` / `sortDisabledReason`, `pinFirstColumn`, resizable columns (`onColumnResize`) and
  `onRowDoubleClick`, for OpenStare's attribute table.
  Since 0.2.7, `headerDividers` draws a faint line between header cells.
  Since 0.2.8, `onColumnReorder` lets users drag headers (or Alt+Shift+Arrow) to move columns.
  Since 0.2.11, `onRowContextMenu` reports a row's right-click, Shift+F10 or ContextMenu key.
  Since 0.2.9, `selection` adds a fixed checkbox column (row boxes + a header all/none/some box)
  for a caller-owned selection, and `onRowClick` receives the modifier keys held.
- `MultiSelect` — a dropdown of checkboxes; since 0.2.6 optionally an `xs` icon button (`icon`)
  whose list floats below it (`align`), for toolbars. Since 0.2.56 the field's list floats too, in
  a `Popover` above `Modal`, instead of pushing the form below it open.
- `Textarea` — since 0.2.59, the multi-line field with `Input`'s look (it shares `ui-input`):
  `rows` (default 6, resizes vertically), `mono` for text whose line breaks matter, `error`; every
  other `<textarea>` attribute passes through.
- `TagInput` — since 0.2.20, free-entry values as removable chips: Enter or comma adds (a pasted
  list is split; since 0.2.21 also a comma typed on a touch keyboard or autofilled, and the
  placeholder shows only while there are no chips), Backspace in the empty input removes the last, each chip has a ×; values are
  trimmed and de-duplicated, with optional `normalize`, `validate` (the message shows under the
  field), `suggestions` (typeahead), `maxItems`, `removeLabel`, `disabled` and `readOnly`.
- `Select` — a native single-select over `{ value, label, disabled? }` options with an optional
  "nothing chosen" `placeholder` (reported as `null`); since 0.2.13 it passes `id`, `name`,
  `required`, `title` and `ref` through to the `<select>`. Since 0.2.63, `searchable` turns it
  into a text box that narrows the options as the user types (for long lists, listing at most 200
  matches at once), and `autoFocus` focuses it on mount in either mode. Since 0.3.4 the list, like
  every `TypeaheadPicker`'s, opens over a dialog or panel that would cut it off, and Escape closes
  only the list.
- `Modal` — the standard dialog; since 0.3.4 `closeOnBackdrop={false}` keeps a form open when the
  user clicks beside it, and a drag that starts inside a dialog never closes it.
- `Pagination` — offset/limit paging; since 0.2.5 optionally with First/Last buttons (`showEnds`),
  a page-size select (`pageSizes` + `onLimitChange`) and a "Page X of Y · N features" label
  (`label="page"`).
- `UnitSelect` and `units.ts` — the shared unit dropdown and conversions (distance, elevation,
  elevation reference, orientation, confidence); since 0.2.18 also `speed` (`mps`, `kph`, `kn`, `mph`;
  `speedToMetersPerSecond` / `speedFromMetersPerSecond`) and `time` (`s`, `min`, `h`, `d`;
  `durationToSeconds` / `durationFromSeconds`).
- `Tabs` / `TabPanel` — WAI-ARIA tabs with automatic activation and arrow-key navigation.
- `Stepper` — compact wizard step header; completed or failed steps can be revisited, upcoming
  ones cannot.
- `ProfileChart` — distance against height along a path (plain SVG, token colours, responsive
  width): `null` heights break the line, with an optional dashed sight line and obstruction
  marker. Added 2026-10-06 (first consumer: ATLAS terrain analysis, #275).
- `BreaksHistogram` — a field's distribution as bars in its class colours, with its class breaks as
  handles to drag or move with the arrow keys (read-only without `onBreakChange`); plain SVG,
  responsive width. Added 2026-11-09 (first consumer: the Graduated style's breaks, OpenStare
  #458).
- `RangeSlider` — a dual-handle numeric range (a minimum and a maximum that never cross), with
  each end's value shown through `formatValue`; `ZoomRangeSlider` is built on it. Added 2026-11-12
  (first consumer: the cluster size range, OpenStare #464).
- `PlaybackTimeline` — a time axis for playing data back: one named swim lane per series
  (`density` bars and/or `instants` marks, `loading` / `error`), a resizable time range whose end
  is the playhead (drag to move, handles to resize, press elsewhere to scrub; continuous
  `onSelectionChange(sel, { final })`), and controlled playback (`playing`, `onStep`, `step` from
  presets or Custom…). It owns no timer: the caller advances with `advanceSelection`; the pure
  helpers (`clampSelection`, `moveSelection`, `resizeSelection`, `scrubSelection`, `formatStep`,
  `stepFromUnit`, `STEP_PRESETS_MS`) are exported. Added 2026-11-18 (first consumer: the ATLAS
  timeline, OpenStare #331/#532).
  0.2.47: `live` shows a LIVE badge beside the range readout (OpenStare #536).
  0.2.48: `resizable` (+ `storageKey`) adds a drag handle on the top edge that resizes the height,
  persisted like `SideNav`'s width (`readTimelineHeight`/`writeTimelineHeight`); the toolbar puts the
  step size (with an InfoTip) left, playback centred, readout and zoom right (OpenStare #536).
  0.2.49: the step size sits directly left of the playback buttons, the two centred together
  (OpenStare #536).
  0.2.50: the readout (and LIVE) move to the left; the step size sits directly right of the
  playback buttons, still centred together; zoom stays right (OpenStare #536).
  0.2.51: the toolbar is configurable. `toolbar` (`PlaybackToolbarLayout`) lists which controls sit
  in the left, centred and right cells (`'readout' | 'live' | 'playback' | 'step' | 'zoom'`; a
  control listed nowhere is hidden; default `DEFAULT_PLAYBACK_TOOLBAR`), and `stepInfo` sets the step
  size's InfoTip text (`null` hides it). An app rearranges the toolbar without a stareSDK release.
- `RampPicker` + the ramp registry (`RAMPS`, `sampleRamp`, `rampById`, `rampGroupOf`,
  `RAMP_GROUPS`, `getRandomByIdPalette`, `hashToPaletteIndex`, the `DEFAULT_*_RAMP_ID`s) — the one
  list of colour ramps, each with its full published stops (ColorBrewer, matplotlib, Cividis,
  Turbo, and a Heat gradient); every picker lists every ramp, grouped Sequential / Diverging /
  Qualitative, and previews exactly the stops the map draws. Exported in 0.2.43 (OpenStare #463); Cividis's stops corrected to matplotlib's table in 0.2.44.
- `MapSymbolEditor` (0.2.73) — the dialog that edits a layered map symbol: shape and icon layers, top
  first, each with a colour (its own or the layer style's), opacity, size, position and rotation,
  and optionally turning with the feature's heading. The canvas moves, resizes and turns the
  selected layer; the app passes the icon catalog. `onSaveFavorite` adds a star to the title bar.
  `MapSymbolFavorites` is the button and grid that pick a saved symbol, and `MapSymbolPreview` draws
  one symbol at a size. `MapSymbolLayer`, `MAP_SYMBOL_SHAPES` (SVG paths) and
  `mapSymbolLayerTransform` let a map renderer draw exactly what the editor shows.
- `MapSymbolIconPicker` (0.2.75) — a small button that shows one icon of the catalog and opens the
  catalog to change it or to choose none, for a list that gives each value its own icon.
- `MapReferencePoint` (0.3.3) — where a map has just gone: a ring that pulses three times in `color`
  and, given a `marker` symbol, that symbol standing on the point until its × calls `onDismiss`.
  Put it in the zero-size element the map engine keeps at the point (a MapLibre `Marker`'s).
- `FontPicker` (0.2.73) — a font list that shows each name in its own font; `onOpen` (0.2.75) lets the app load the fonts
  only when the list opens.

- `ChatLog` — since 0.2.64, a shared append-only message log, IRC style: `[HH:MM:SSZ] <CALLSIGN>
  text`, the callsign in the author's `ChatLogColor` with their name on hover, notification lines
  (bell, warning colour) and event lines in italics, and a rule at each UTC day. `places`
  (UTF-16 `offset`/`length` spans of the text) render as chips with a pin that call `onPlace`.
  `composer` adds the message box (Enter sends, Shift+Enter breaks the line, `actions` beside Send,
  `error` under it, `composerRef` for inserting at the cursor); without it `readOnlyNote` shows.
  Scrolling to the top calls `onLoadOlder` while `hasOlder`; the log stays on the newest line while
  the reader is at the bottom. `status` covers loading and error. `ChatColorPicker` is the
  swatch group a participant picks their colour from (`CHAT_LOG_COLORS`).

## Catalog components

Added in 0.2.25 for OpenStare's LEDGER content-management overhaul (later FORGE and LOOM); data
in through props only:

- `SearchInput` — the search field: `Input`'s look with a leading search icon and a clear button
  (Escape clears too); controlled `value`/`onChange`, optional `onDebouncedChange` after
  `debounceMs` (default 250, immediate on clear), `placeholder`, `aria-label`, `autoFocus`,
  `size` `sm`/`md`, `disabled`.
- `EmptyState` — the quiet centered "nothing to show" state: optional `icon`, `title`, optional
  `description` and `action` slot (pass a `Button`), `size` `sm`/`md`.
- `SegmentedControl` — one choice from a few views or modes (grid / table): the `ButtonPalette`
  row of ghost `Button`s with the chosen one `active`, as a `radiogroup` with arrow-key
  navigation; options `{ value, label?, icon?, ariaLabel? }`, `size` `sm`/`md`, `disabled`.
- `ItemCard` — a catalog item as a full-width `row` or a grid `tile` (thumbnail on top, or the
  type icon in a neutral placeholder): type icon, title, `subtitle`, `description` (3 lines),
  `badges` and `actions` slots, `owner`, `tags` (up to `maxTags`, then "+N"; `onTagClick`),
  `meta`, `onClick` with Enter/Space, `selected`, a `selectable` checkbox and an optional
  favorite star (`onFavoriteChange`). Clicks in the slots, checkbox, star and tags never reach
  `onClick`.

0.2.26: `ItemCard` `size` `md`/`lg` scales a tile (taller 3:2 thumbnail, larger type, four
description lines), and a tile clips with `overflow: clip` so a grid of tiles in a
height-limited scroller no longer squeezes them to their thumbnails. `Badge` `onRemove` (with
`removeLabel`, `removeDisabled`) makes a removable chip, the one `TagInput` uses. `Facets`
`children` replaces the option list under the same header and Clear, for a facet chosen through a
search field instead of a list.

0.2.28: `ItemCard` `banner` is a strip across the card's top edge in both layouts (above a tile's
thumbnail, above a row's content), e.g. an `ItemClassificationBar` for the item's classification.

0.2.29, for OpenStare's user directory (kineticlogic-io/OpenStare#391):

- `PersonChip` — the one clickable way to show a person anywhere: `Avatar` + display name as ONE
  button (`name`, `avatarSrc`, `username` for the initials fallback, `size` `sm`/`md` = 16/20 px
  avatar, `onClick`, `ariaLabel` default "Show <name>'s profile", `subtitle` second line, `style`).
  Without `onClick` it is plain text. It inherits typography, so it sits inline in a sentence
  ("deleted by <PersonChip/>"); accent on hover and an accent focus ring, like a link.
- `PersonCard` — a directory entry in the `ItemCard` family, built on the same card internals: a
  large avatar in place of the thumbnail, `name`, `position`, `organization` · `site`, `skills`
  (up to `maxSkills`, default 4, then "+N" with the rest as its tooltip; `onSkillClick`),
  `onClick` with Enter/Space, `layout` `row`/`tile`, `selected`, `banner`, `ariaLabel`. Skill
  clicks never reach `onClick`.
- `ItemCard` `onOwnerClick` makes the owner a `PersonChip` button whose clicks never reach the
  card's `onClick`; without it the card is unchanged.

0.2.53: a `Facets` option may carry `dividerBefore`, a thin rule (`role="separator"`) drawn above
it that separates it from the options before it in the same group, for example Private / Cells /
Public, then a rule, then Shared with me. The option toggles through `onToggle` like the others.

0.2.27: a `Facets` option may carry `subOptions` (with `subLabel`), a second level rendered
directly beneath that option — not after the whole list — toggled through `onToggleSub` and
marked from `subSelected`.

- `Breadcrumbs` (0.2.26) — the trail from the app's home to the current page: `items`
  `{ label, href?, icon?, hideLabel?, onNavigate? }[]`; every crumb but the last is a real link
  (plain clicks go to `onNavigate`), the last is the current page (`aria-current="page"`).
  `TbArrowBadgeRight` separators; `hideLabel` shows only the icon with the label as its name and
  tooltip; labels before the last truncate past `maxItemWidth` with the full label as a tooltip.

0.2.30, for OpenStare's CODEX homepage (kineticlogic-io/OpenStare#392):

- `Timeline` — dated entries on a horizontal time axis in greedily packed, never-overlapping
  lanes: `entries` `{ id, label, start, end?, tone?, meta? }[]` (`start`/`end` an ISO string or
  `Date`; with `end` a bar, without it a point marker; `tone` `accent`/`info`/`warning`/`neutral`;
  `meta` joins the label and dates in the tooltip and accessible name), `onSelect(id)` /
  `selectedId`, `height` (default 260; extra lanes scroll), the visible window uncontrolled
  (`initialRange`, else fitted to the entries) or controlled (`range` + `onRangeChange`, which
  reports `{ start: Date, end: Date }`), `aria-label`, `now` (the "today" line; `null` hides it),
  `emptyTitle` / `emptyDescription`. The axis adapts from centuries to days (UTC); drag pans,
  wheel or pinch zooms about the pointer, and zoom-in / zoom-out / fit buttons sit above the axis.
  Entries are buttons in time order with one tab stop: arrow keys move (panning off-screen entries
  into view), Home / End jump, Enter selects, `+` / `-` zoom. Labels sit inside a wide bar or
  beside it, truncated before the next entry with the full text as a tooltip. Only entries near
  the view are rendered, placed with transforms. The pure parts (`packTimelineLanes`,
  `timelineTicks`, `fitTimelineSpan`, `zoomTimelineSpan`, `panTimelineSpan`) are exported too.

0.2.31, `Timeline` polish for the CODEX homepage:

- Labels show in full where there is room: lane packing reserves each label's width (measured
  with an `OffscreenCanvas` in `--font-sans`, estimated where it cannot measure) beside a point or
  a bar too short to hold it, so a nearby entry takes another lane instead of cutting the label
  short. A bar holds its label inside only when the whole label fits; otherwise it sits beside.
  Truncation (with the tooltip) is the last resort: past 240 px or at the edge of the view.
  `TimelineLaneItem` gains an optional `footprint` (ms) for this, and
  `estimateTimelineLabelWidth(text, fontSizePx?, letterSpacingEm?)` is exported.
- The "today" label never overlaps an axis label: it sits right of the line, else left of it,
  and only when neither side is clear does it hide the one tick label it covers
  (`layoutTimelineAxisLabels(ticks, today, plotWidth)`, exported).
- Auto height: without `height` the timeline is as tall as its lanes, between `minHeight`
  (default: room for two lanes) and `maxHeight` (default 320), and more lanes scroll; an empty
  timeline is 140 px. An explicit `height` works as before (0.2.30 defaulted to 260).

0.2.32, for OpenTrack's source workspace samples (kineticlogic-io/OpenTrack#104):

  Since 0.2.36 it also spans short recordings and picks times: `minSpanMs` (down to a second;
  below three days the axis gains hour, minute, second and sub-second ticks and tooltips carry the
  time), `nowLabel` (the `now` line's label; default "Today", `null` for none), `onTimePick` (a
  click on the plot outside an entry reports the time under it) and `interaction: 'scrub'`
  (press-and-drag picks times, Shift+drag pans, arrow keys on the focused plot step the time from
  the `now` line). Without them nothing changes.
  Since 0.2.37 it also draws a density histogram: `density` (`start`, `end` and `series`, each
  `{ label, tone, counts }` with one count per equal bucket) stacks the series' bars between the
  toolbar and the axis, each bar its bucket's share of the busiest bucket in view, with the span and
  each count as its tooltip. With `density` and no entries the plot and the zoom controls render
  (no empty state, no lanes, no fit button).
- `Tray` — a panel docked to the bottom of its container, like a browser's developer tools:
  `open` / `onOpenChange`, `title`, `actions` (header controls whose clicks never toggle it),
  `height` (default 260) within `minHeight` / `maxHeight` (120–640), `storageKey` to keep the
  user's height, `aria-label`. The header bar is always there; open, the body scrolls on its own
  and is resized by dragging its top edge, or with the arrow keys, Home and End there (a
  `separator` with its value). Place it last in a flex column so the content above gives way.
- `RecordTable` — records side by side: `rows` `{ id, label?, value?, before?, dropped? }[]`, one
  column per field (nested fields as dotted paths, arrays whole), `pinned` paths first. With a
  row's `before`, added and changed fields are tinted (`--color-accent`, `--status-warning`) and
  removed ones struck through, unless `showChanges={false}`; a `dropped` row shows its reason
  across the row, dimmed. `selectedId` / `onRowClick` (click, Enter or Space), `maxCellWidth`
  (default 240; longer values are cut, with a tooltip), `empty`. The header and first column stay
  in view as it scrolls. `flattenRecord`, `recordColumns`, `cellChange` and `formatCell` are
  exported.

0.2.33: `RecordTable` `draggableColumns` — a column's header can be dragged out, carrying its
field path as `RECORD_FIELD_MIME` (`application/x-staresdk-record-field`, exported) and as text,
for a drop target elsewhere (OpenTrack drops a sample's field onto a Map step to map it).

0.2.38: `Badge` `fill` takes a fill colour of the caller's own as hex (`#RRGGBB` or `#RGB`) in place
of `color` — OpenStare colours VANTAGE's result chips with each class's map colour
(kineticlogic-io/OpenStare#406). The text is chosen against it by the same `contrastText()`;
`outline` uses it for the border and text; a value that is not hex falls back to `color`.

## Optional entry points

Five components live behind their own subpath so the main barrel never loads their heavy optional
peer dependencies:

| Import | Component | Optional peers |
|--------|-----------|----------------|
| `@kineticlogic/staresdk/chart` | `TimeSeriesChart` — compact line chart over time (uPlot canvas); colours and fonts resolved from tokens and re-resolved on theme change, series pick a `tone`, legend shows values under the cursor | `uplot` (also import `uplot/dist/uPlot.min.css`) |
| `@kineticlogic/staresdk/code-editor` | `CodeEditor` — CodeMirror 6 JSON/HTML/text editor, token-themed, with parse and caller-supplied diagnostics and (since 0.2.10) caller-supplied completions | `@codemirror/{state,view,commands,language,lang-json,lang-html,lint,autocomplete}`, `@lezer/highlight` |
| `@kineticlogic/staresdk/graph-view` | `GraphView` — a graph of nodes and links, as a network to analyse or a directed graph in layers (lineage, provenance, dependencies), drawn on the GPU (deck.gl) so tens of thousands of nodes stay interactive: nodes as circles or as icons from the caller's sprite sheet (`icons`, the one its map uses), data colours on nodes and links or a theme `tone`, a `sublabel` under a node's label, link `label`s, `directed` links ending in an arrowhead, `ended` links dashed, `dimmed` to fade rows outside a range, `layout` `network` (force-directed, settling in short slices that wait while the user holds the pointer down) or `hierarchy` (layers along link direction, top to bottom or left to right, up to 2,000 nodes) or `rings` (by distance from `centerId`), nodes that stay keep their place, nodes the user drags stay where they are put (`positions`/`onMove`), controlled multi-selection (`selectedIds`/`onSelect`; Shift, Ctrl or ⌘ toggles; Shift and a drag, or `tool="box"`, selects a box) in the caller's `selectionColor`, `onLinkClick` and `onNodeMenu`, labels where there is room up to 1,500 nodes and on selected ones above, a `ref` with `zoomBy`, `fit` and `toPng` (the whole graph or the view, with an optional legend, given as items or as a function of the node ids in the picture), and a `placeholder` for the empty, loading or error state | `@deck.gl/core`, `@deck.gl/layers`, `d3-force`, `@dagrejs/dagre` |
| `@kineticlogic/staresdk/flow-canvas` | `FlowCanvas` (0.2.22) — editable drag-and-drop flow (LOOM's feed editor): React Flow with every colour variable on tokens, consumer-supplied node renderers, a palette (drag a step on or press Enter on it; `onDropNode(type, position)`; since 0.2.24 an item's optional `group` lists it under a quiet uppercase section heading, groups in first-appearance order, ungrouped items without one), `isValidConnection`, zoom/fit controls, optional minimap, Delete removes the selection, `readOnly` | `@xyflow/react` (also import `@xyflow/react/dist/style.css`) |
| `@kineticlogic/staresdk/map-view` | `MapView` — MapLibre GL map of points, polylines and (since 0.2.58) polygon `areas`, styled as the offline basemap (theme- and, since 0.2.62, look-aware: glowing borders and selection ring, no vice scanlines) or drawn over the app's own MapLibre `basemap` style (0.2.58), with selection, fit-to-points and parent-driven `fitTo` | `maplibre-gl` (also import `maplibre-gl/dist/maplibre-gl.css`) |
| `@kineticlogic/staresdk/windows` | `WindowLayout` (0.2.66) — an app's windows tiled and stacked around one main window (drag a tab onto an edge to tile, onto a tab strip to stack), pane windows popped out to a same-origin browser window that shares the page's React tree and memory, a map-window limit, `visible` passed to each window so a hidden map can drop its layers, and the layout reported through `onLayoutChange` and restored from `saved`. Under a strict CSP the pop-out page carries its own `<meta property="csp-nonce">`, which styles the copied sheets. Overlays opened inside a popped-out window (popovers, menus, dialogs, tooltips) render in that window (0.2.68). `marking` puts the classification banner at the top and bottom of a popped-out window, its layout between the bars (0.2.69). A kind's `initialSize` sets its window's starting size along the split it opens into ; `{ edge }` places a window along one edge of the whole layout (0.2.70). A kind's `onCloseRequest` may refuse its tab's close, keeping the window where it is (0.2.71). A pane kind with `instances` opens one window per key the app passes to `open` (`{ key, title }`), such as a table per layer, `windowIds(kind)` lists a kind's open windows, `isPoppedOut(id)` says whether one is popped out, and a kind's `titleOf` keeps its tabs' titles current. A confirm asked from a popped-out window opens in that window (0.2.72). `initialSize` also takes a percentage of the layout's width (`'20%'`) for a window that opens beside (0.2.74). A closed window's space goes to the main window, and every other window keeps its size (0.2.76). A window opened beside the others takes its space from the main window too (0.2.77) | `dockview-react` (also import `dockview-react/dist/styles/dockview.css`) |
| `@kineticlogic/staresdk/notebook-output` | `NotebookOutput` (0.2.58) — one Jupyter (nbformat 4) cell output: stream text, an error, or a display's richest MIME representation: a Vega-Lite chart (expressions interpreted, so no `unsafe-eval`), GeoJSON on a `MapView` with its table, a Table Schema table in a `DataTable` with the rows it shows of the total, PNG/JPEG/SVG images, sanitized HTML, Markdown, JSON, plain text | `vega`, `vega-lite`, `vega-embed`, `vega-interpreter`, `dompurify`, `maplibre-gl` (set up as for `MapView`) |

```tsx
import { CodeEditor } from '@kineticlogic/staresdk/code-editor'
import { MapView } from '@kineticlogic/staresdk/map-view'
import 'maplibre-gl/dist/maplibre-gl.css'
import { GraphView } from '@kineticlogic/staresdk/graph-view'
import { FlowCanvas } from '@kineticlogic/staresdk/flow-canvas'
import '@xyflow/react/dist/style.css' // FlowCanvas (a superset of base.css)
import { TimeSeriesChart } from '@kineticlogic/staresdk/chart'
import 'uplot/dist/uPlot.min.css'
import { WindowLayout } from '@kineticlogic/staresdk/windows'
import 'dockview-react/dist/styles/dockview.css'
```

`MapView` also needs MapLibre's worker URL set once by the app, because MapLibre resolves its worker
relative to its own module and a bundle breaks that (OpenStare does the same in
`MapLibreBasemapLayer`). With Vite:

```ts
import { setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
setWorkerUrl(maplibreWorkerUrl)
```

## Design-token contract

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
eight `ChatLog` author colours (`--chat-amber` … `--chat-pink`, themed, 4.5:1 on every surface),
`--surface-layer-2`, `--border-strong`, `--text-muted`, `--text-inverse`, `--color-link`, plus the
shadow/radius/font/spacing scales. Always reference a token by `var(--token-name)` or its
`chromeTheme.ts` field — never hardcode a color or font literal in a consuming app's own styling
of these components.

Map feature, track, tactical, and data-viz colors used inside OpenStare's own layer-rendering code
are deliberately **theme-invariant** — that domain-color set is out of scope for this package,
which covers only UI chrome. The basemap under them is chrome and does follow the look and theme
(`appMap`, since 0.2.62); the title screen's ambient tracks are the one track exception
(`landingTracks`).

## Icons

Every icon rendered by a `staresdk` component comes from `react-icons/tb` (Tabler) — the same
hard rule OpenStare itself follows. Consumers building around `staresdk` components should use
`react-icons/tb` for any additional icon needs to keep a visually consistent icon set; no other
`react-icons/*` set, icon library, or Unicode glyph/emoji is used as an affordance icon anywhere in
this package.

## Hardcoded-hex exceptions

The files that write the palette values themselves are exempt from the color-literal gate; the
list and its reasons are in [ADR 0001](docs/decisions/0001-design-tokens-and-palette-sources.md).
Two of those values matter to apps that style around this package:

- **`badgeTokens.ts`'s `BADGE_BG`** — a per-theme map (`Record<'dark' | 'light',
  Record<BadgeColor, string>>`) of raw hex values. `Badge.tsx`'s `contrastText()` parses these as
  WCAG luminance numbers; a `var()` string would parse as `NaN`. It is the standard look's map;
  the other looks carry theirs as `themeFor(theme, look).badgeBg`.
- **`chromeTheme.ts`'s `severityRamp`** — the shared status-severity ramp (`live`/`lagging`/
  `degraded`/`stale`/`offline`/`gps`/`fallback`) used by topology/map/HUD-style consumers. It
  deliberately keeps its own hues distinct from the `--status-*` token set.

## Content Security Policy

stareSDK works under a strict policy: `style-src 'self' 'nonce-…'`, with no `'unsafe-inline'`
([W3C Content Security Policy Level 3](https://www.w3.org/TR/CSP3/)). Its CSS ships in
`styles.css`, including MDText's `.wiki-md`, `.chat-md` and `.tool-result-md` prose rules. Only two things make styles at runtime,
and both take the page's nonce:

- **CodeEditor:** CodeMirror's `<style>` gets it through `EditorView.cspNonce`.
- **Mermaid diagrams (MDText, `MermaidDiagram`):**
  - While mermaid renders, the `<style>` it makes gets the nonce, and any `style` attribute set
    from script is applied through CSSOM instead.
  - The finished SVG is mounted the same way (`mountSvg`).
  - This only changes what scripts do. A `<style>` or `style` attribute in markup injected into
    the page is still refused.
- **`mountHtml(host, html)`** mounts outside HTML (map popups, for example) through the same
  pipeline, with its `style` attributes applied through CSSOM. Only body content is mounted;
  head-level content (a leading `<style>`, `<link>`, `<meta>` or `<title>`, or a full HTML
  document's `<head>`) is not.
- **Both mount functions take markup that is ALREADY safe** — sanitised HTML (DOMPurify, for
  example), or Mermaid's `securityLevel: 'strict'` output. They make it work under the policy;
  they are not sanitisers. As defence in depth they remove scripts, `<link>` elements, embeds,
  frames, `<template>`, SVG animation elements and external SVG references (`<use>`, `<feImage>`,
  patterns, gradients…), unwrap forms (keeping their content), and drop event-handler and form
  attributes, `javascript:`/`vbscript:` URLs and every `data:` URL but a non-SVG image; `<a>`
  hyperlinks are kept.
  `mountHtml` also removes `<style>` elements; `mountSvg` gives its own the nonce.

stareSDK finds the nonce in `<meta property="csp-nonce" nonce="…">`, the tag Vite's
`html.cspNonce` writes. If the server fills in that placeholder on each load, no code is needed.
Otherwise, call `setCspNonce(nonce)` before rendering. Pass the same nonce to framer-motion's
`<MotionConfig nonce>`, because some components animate with it.

Chromium reports a violation for every `style` attribute in a document parsed with DOMParser
(DOMPurify's inside mermaid, and the diagram's own), even though nothing from that parse is
applied. So a page with Mermaid diagrams logs those reports. A page without them logs none.

## Peer dependencies

`staresdk` declares its runtime dependencies as `peerDependencies` so a consuming app controls the
installed versions rather than getting a second copy bundled in:

`react`, `react-dom`, `react-icons`, `framer-motion`, `@dnd-kit/core`, `@dnd-kit/sortable`,
`@dnd-kit/utilities`, `react-markdown`, `remark-gfm`, `remend`, `mdast-util-find-and-replace`, and `mermaid`
with `d3-zoom` and `d3-selection` (**optional** — only loaded via dynamic imports when a Mermaid
diagram renders; omit them entirely if you never render Mermaid diagrams).

## App-shell components (props only)

Added for OpenStare's migration onto this package (#31). Each takes its data as props, so the SDK
never depends on a router, an app context, or an API client; the host app keeps that wiring.

- `AppCard` — the landing-page app tile (icon, uppercase label, description; 180 × 160 glass tile
  with a hover lift; when `disabled`, dimmed with no link and its `disabledTooltip` shown in a
  `Tooltip` on hover or focus — 0.2.23). Which apps a user may see is the
  host's concern.
- `HomeButton` — the header "Home" link.
- `AppCard` and `HomeButton` render real links (`href`), so Ctrl/⌘-click still opens a new tab;
  pass `onNavigate(href)` to route a plain click through your router.
- `AssistantButton` — `{ open, onToggle }`, a `ToolbarButton`.
- `ClassificationBanner` — `{ enabled, text, background, color }`: fixed top and bottom strips
  above everything; reserve `BANNER_HEIGHT_PX` via `--banner-height`.
- `ClockBadges` — `{ clocks }`: ticking header clocks with a width staircase. `null` means "not
  known yet" and renders nothing (no default clock flashes during a page change); `[]` means none.
- `Avatar` — circular avatar; pass a resolved `src`. Missing or failing images fall back to a
  designed initials circle.
- `PageHeader` accepts `portalTarget` to render the bar into an app-shell slot (keeping it full
  width beside docked panels) while an in-flow spacer reserves its footprint.
- `Disclosure` (inline expander) and `VirtualList` (windowed list) are also here.
- `ResizableSidePanel` — since 0.3.2, a panel at the `side` of a flex row whose width the user drags
  or moves with the arrow keys, held as a percentage of the row (`defaultPercent`, `minPercent`,
  `maxPercent`) and kept in `localStorage` under `storageKey`. `handleLabel` names the handle.
- `AgentActivity` — since 0.2.57, the agents an assistant turn runs, live: a row per agent with its
  state (Working, Done, Failed) and current step, opening to its steps and the last lines of its
  streamed thinking; it folds into its `summary` line while the answer streams.
  0.2.58 drops `chromeTheme`'s `reasoningStep` colour, whose only user was the chain
  `AgentActivity` replaces.

## Lint

`npm run lint` (part of `npm run check`) runs the same base rules as the app plus the raw-color-
literal gate (`eslint/colorLiteralGate.js`, shared with `openstare/eslint.config.js`): colors come
from the design tokens, with a small file allowlist for files that exist to hold literals.

## Development

```sh
npm install --legacy-peer-deps
npm run check     # typecheck, lint (including the color-literal gate) and tests
npm run build     # dist/
```

The quality gate, project rules and decisions are in [`CLAUDE.md`](CLAUDE.md),
[`docs/CONVENTIONS.md`](docs/CONVENTIONS.md) and [`docs/decisions/`](docs/decisions/). To release,
follow [`docs/RELEASE.md`](docs/RELEASE.md).

## License

[MIT](LICENSE). © 2026 kineticlogic.io. For consulting or support, email
[admin@kineticlogic.io](mailto:admin@kineticlogic.io).

