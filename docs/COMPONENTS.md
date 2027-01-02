# Component notes

Behavior and props worth knowing beyond the [component guide](https://kineticlogic-io.github.io/stareSDK/),
which shows every component live with its props table.

## Page structure

- `MDText`: Markdown (GitHub-flavored, no raw HTML) in one of three prose skins (`wiki`,
  `chat`, `tool`). Tables keep whole words and scroll sideways when too wide; links use the link
  color. `streaming` closes unfinished bold, italics, inline code and links (remend) while a
  message is still arriving. Each ```mermaid fence renders as a `MermaidDiagram`.
- `MermaidDiagram`: one Mermaid diagram in a pan-and-zoom view (drag, ctrl/cmd + wheel or pinch,
  and zoom in, zoom out and fit buttons). It opens at a legible size; charts (pie, xychart) take
  the same series colors as `TimeSeriesChart`. `renderError` replaces the default inline error.
- `CollapsibleSectionHeader`: the 32px header row of a collapsible section inside a panel:
  chevron, uppercase label, optional `trailing` controls beside (never inside) the toggle. The
  caller owns `expanded` and the content.
- `ContentListFrame`: a searchable content list's page: search box and toolbar, facet rail, the
  list's loading, error, empty and no-match states, and pagination. With `contentListLayout`'s
  `GRID_COLUMNS` / `GRID_GAP` for a card grid of fixed-size cards. The app passes its page sizes
  and result window.
- `HeaderIconButton`: the page header's square icon button that opens a popover (an app
  launcher, notifications), at the shared header-control height. Built on `ToolbarButton`.
- `ToolbarButton`, `ToolbarChip`, `Toolbar`: the one button for page headers and toolbar rows
  (size `header` 34px glass, or `row` 24px ghost; `pressed`, `menu`, `iconOnly`), an open tool's
  chip with a close button, and the 32px row under the header that holds them.
- `SelectionBar`: what is selected in a map or a graph and what can be done with it, over the
  bottom of the view: a count that can list its `groups` to keep one, the actions, and clear.
- `KebabMenu`: a ⋮ actions menu: a ghost icon button and an anchored `Popover` menu whose items
  the caller renders. Clicks never reach the surrounding row; open state is its own or the
  caller's.
- `PageHeader`: the glass page title bar. Rendered in place, with the home button, clock badges, assistant and user chip
  as optional `leading` / `center` / `actions` slots.
- `CollapsiblePanel`: the titled, collapsible section every page is built from. It has `titleActions` (after the title) and `actions`
  (right-aligned) slots in the title row for the panel's own compact controls, such as a table's
  search and filters; clicks there never toggle the panel.
- `SideNav` with `DockProvider` / `useDock`: the drawer for detail views, docked left or right,
  resizable, stacking with other drawers and reserving page width through `--assistant-width` /
  `--dock-left-width`. `SideNav` must be
  rendered inside a `DockProvider`. `--sidenav-top-offset` (a `Toolbar` row under the header) and `--sidenav-bottom-offset` keep it clear of page bars.
- `Tabs` `variant="bar"` is the primary tab bar under the header: uppercase, `0.08em`, accent for the selected tab.

## Data and navigation

Compact by default, and neutral in color:

- `Popover`: an anchored, portaled floating panel (kebab menus, pickers): flips and clamps to the
  viewport, stays clear of the classification banners, closes on Escape / outside press / anchor scroll;
  `maxHeight` caps its height; it is placed by its rendered width (kept on
  screen; `align="end"` lines up with the anchor's right edge) and a press inside anything its
  children portal (e.g. a color picker) does not close it. `Popover`, `Flyout` and
  `ColorPicker` opened inside a `Modal` stack above it, and Escape closes only them.
- `Button` `floating` — for a button over scrolling content or a map: a transparent
  variant gets a solid glass fill and border, every variant the standard shadow; hover turns the
  border to the accent, a press nudges it down, keyboard focus draws the accent ring.
- `Checkbox`: a themed real checkbox with label, indeterminate and disabled states.
- `RadioGroup`: one choice from a short visible list: real radios in a `radiogroup` (one
  tab stop, arrow keys move and choose), options with `description`/`disabled`, vertical or
  horizontal, accent-tinted, tokens only.
- `ButtonPalettePopover`: the flyout a `ButtonPalette` button opens: rendered in place
  beside its trigger (`side` right/left/top/bottom, flips when there is no room; `align`
  start/center/end, or lined up with another element via `alignTo`), kept clear of the
  classification banners and inside any ancestor that clips its overflow, glass surface, closes on Escape and
  outside press (`closeOnOutsideClick={false}` keeps a drawing tool open), optional `title`,
  `autoFocus`, focus back to the trigger on close, `panelRef`, optional `isolatePointer` over a canvas. Separate from `Popover`, which hangs
  menus and pickers below a control.
- `ContextMenu` / `ContextMenuItem`: right-click menu shell; keyboard-operable
  (focus on open, arrows/Home/End, Enter/Space, Escape/Tab close, focus returns to the opener);
  `size="sm"` is the compact menu (10px text, tight rows, as wide as its content).
- `InfoTip`: an ⓘ beside a label whose bubble explains it (hover or focus, above a `Modal`); `interactive` lets the bubble hold links: it stays open as the pointer moves in, a click
  pins it, Escape or a press outside closes it.
- `Tree`: collapsible tree in `none`/`single`/`multi` selection modes; a node's
  `description` shows in a `Tooltip` while its row is hovered or focused (`aria-describedby`). A node may carry a symbol (`icon`), a quiet `note`, an eye (`shown`, reported through
  `onShownChange`) and a kebab (`menu`), and `variant="contents"` is the contents list of a map or
  a graph.
- `KeyValueTree`: a read-only, collapsible tree of `key: value` rows for structured
  metadata (file headers, decoded telemetry): caller-owned expansion, an optional interpreted
  reading shown before the raw value, muted absent values, long payloads in a bounded monospace
  block, `heading` rows that caption a group, `table` rows that expand to a neutral table (bands,
  assets), rows that expand to caller-rendered content, a per-value copy button (hover or focus,
  copies the raw value), query highlighting, and an indent cap. Its helpers —
  `filterKeyValueTree` (prunes to matches, returns the ancestors to expand),
  `keyValueMatchRanges` and `jsonToKeyValueNodes` — are exported too. The copy
  button shows on row hover or focus and announces the result politely.
- `DataTable`: sortable columns (stable, nulls last), optional row selection with keyboard
  activation, sticky header and row virtualization when `maxHeight` is set. Header chrome follows
  the neutral-table rule (weight, uppercase, letter-spacing, bottom border; no fill, no color).
  It also takes `manualSort` (caller-ordered rows, e.g. sorted server-side), per-column
  `sortable` / `sortDisabledReason`, `pinFirstColumn`, resizable columns (`onColumnResize`) and
  `onRowDoubleClick`.
  `headerDividers` draws a faint line between header cells.
  `onColumnReorder` lets users drag headers (or Alt+Shift+Arrow) to move columns.
  `onRowContextMenu` reports a row's right-click, Shift+F10 or ContextMenu key.
  `selection` adds a fixed checkbox column (row boxes + a header all/none/some box)
  for a caller-owned selection, and `onRowClick` receives the modifier keys held.
- `MultiSelect`: a dropdown of checkboxes; optionally an `xs` icon button (`icon`)
  whose list floats below it (`align`), for toolbars. The field's list floats too, in
  a `Popover` above `Modal`, instead of pushing the form below it open.
- `Textarea`: the multi-line field with `Input`'s look (it shares `ui-input`):
  `rows` (default 6, resizes vertically), `mono` for text whose line breaks matter, `error`; every
  other `<textarea>` attribute passes through.
- `TagInput`: free-entry values as removable chips: Enter or comma adds (a pasted
  list is split; also a comma typed on a touch keyboard or autofilled, and the
  placeholder shows only while there are no chips), Backspace in the empty input removes the last, each chip has a ×; values are
  trimmed and de-duplicated, with optional `normalize`, `validate` (the message shows under the
  field), `suggestions` (typeahead), `maxItems`, `removeLabel`, `disabled` and `readOnly`.
- `Select`: a native single-select over `{ value, label, disabled? }` options with an optional
  "nothing chosen" `placeholder` (reported as `null`); it passes `id`, `name`,
  `required`, `title` and `ref` through to the `<select>`. `searchable` turns it
  into a text box that narrows the options as the user types (for long lists, listing at most 200
  matches at once), and `autoFocus` focuses it on mount in either mode. The list, like
  every `TypeaheadPicker`'s, opens over a dialog or panel that would cut it off, and Escape closes
  only the list.
- `Modal`: the standard dialog; `closeOnBackdrop={false}` keeps a form open when the
  user clicks beside it, and a drag that starts inside a dialog never closes it.
- `Pagination`: offset/limit paging; optionally with First/Last buttons (`showEnds`),
  a page-size select (`pageSizes` + `onLimitChange`) and a "Page X of Y · N features" label
  (`label="page"`).
- `UnitSelect` and `units.ts`: the shared unit dropdown and conversions (distance, elevation,
  elevation reference, orientation, confidence); also `speed` (`mps`, `kph`, `kn`, `mph`;
  `speedToMetersPerSecond` / `speedFromMetersPerSecond`) and `time` (`s`, `min`, `h`, `d`;
  `durationToSeconds` / `durationFromSeconds`).
- `Tabs` / `TabPanel`: WAI-ARIA tabs with automatic activation and arrow-key navigation.
- `Stepper`: compact wizard step header; completed or failed steps can be revisited, upcoming
  ones cannot.
- `ProfileChart`: distance against height along a path (plain SVG, token colors, responsive
  width): `null` heights break the line, with an optional dashed sight line and obstruction
  marker.
- `BreaksHistogram`: a field's distribution as bars in its class colors, with its class breaks as
  handles to drag or move with the arrow keys (read-only without `onBreakChange`); plain SVG,
  responsive width.
- `RangeSlider`: a dual-handle numeric range (a minimum and a maximum that never cross), with
  each end's value shown through `formatValue`; `ZoomRangeSlider` is built on it.
- `PlaybackTimeline`: a time axis for playing data back: one named swim lane per series
  (`density` bars and/or `instants` marks, `loading` / `error`), a resizable time range whose end
  is the playhead (drag to move, handles to resize, press elsewhere to scrub; continuous
  `onSelectionChange(sel, { final })`), and controlled playback (`playing`, `onStep`, `step` from
  presets or Custom…). It owns no timer: the caller advances with `advanceSelection`; the pure
  helpers (`clampSelection`, `moveSelection`, `resizeSelection`, `scrubSelection`, `formatStep`,
  `stepFromUnit`, `STEP_PRESETS_MS`) are exported. `live` shows a LIVE badge beside
  the range readout. `resizable` (with `storageKey`) adds a drag handle on the top edge and remembers
  the height (`readTimelineHeight`/`writeTimelineHeight`).
  `toolbar` (`PlaybackToolbarLayout`) lists which controls sit
  in the left, centered and right cells (`'readout' | 'live' | 'playback' | 'step' | 'zoom'`; a
  control listed nowhere is hidden; default `DEFAULT_PLAYBACK_TOOLBAR`), and `stepInfo` sets the step
  size's InfoTip text (`null` hides it).
- `RampPicker` + the ramp registry (`RAMPS`, `sampleRamp`, `rampById`, `rampGroupOf`,
  `RAMP_GROUPS`, `getRandomByIdPalette`, `hashToPaletteIndex`, the `DEFAULT_*_RAMP_ID`s): the one
  list of color ramps, each with its full published stops (ColorBrewer, matplotlib, Cividis,
  Turbo, and a Heat gradient); every picker lists every ramp, grouped Sequential / Diverging /
  Qualitative, and previews exactly the stops the map draws.
- `MapSymbolEditor`: the dialog that edits a layered map symbol: shape and icon layers, top
  first, each with a color (its own or the layer style's), opacity, size, position and rotation,
  and optionally turning with the feature's heading. The canvas moves, resizes and turns the
  selected layer; the app passes the icon catalog. `onSaveFavorite` adds a star to the title bar.
  `MapSymbolFavorites` is the button and grid that pick a saved symbol, and `MapSymbolPreview` draws
  one symbol at a size. `MapSymbolLayer`, `MAP_SYMBOL_SHAPES` (SVG paths) and
  `mapSymbolLayerTransform` let a map renderer draw exactly what the editor shows.
- `MapSymbolIconPicker`: a small button that shows one icon of the catalog and opens the
  catalog to change it or to choose none, for a list that gives each value its own icon.
- `MapReferencePoint`: where a map has just gone: a ring that pulses three times in `color`
  and, given a `marker` symbol, that symbol standing on the point until its × calls `onDismiss`.
  Put it in the zero-size element the map engine keeps at the point (a MapLibre `Marker`'s).
- `FontPicker`: a font list that shows each name in its own font; `onOpen` lets the app load the fonts
  only when the list opens.

- `ChatLog`: a shared append-only message log, IRC style: `[HH:MM:SSZ] <CALLSIGN>
  text`, the callsign in the author's `ChatLogColor` with their name on hover, notification lines
  (bell, warning color) and event lines in italics, and a rule at each UTC day. `places`
  (UTF-16 `offset`/`length` spans of the text) render as chips with a pin that call `onPlace`.
  `composer` adds the message box (Enter sends, Shift+Enter breaks the line, `actions` beside Send,
  `error` under it, `composerRef` for inserting at the cursor); without it `readOnlyNote` shows.
  Scrolling to the top calls `onLoadOlder` while `hasOlder`; the log stays on the newest line while
  the reader is at the bottom. `status` covers loading and error. `ChatColorPicker` is the
  swatch group a participant picks their color from (`CHAT_LOG_COLORS`).

## Catalogs and records

- `SearchInput`: the search field: `Input`'s look with a leading search icon and a clear button
  (Escape clears too); controlled `value`/`onChange`, optional `onDebouncedChange` after
  `debounceMs` (default 250, immediate on clear), `placeholder`, `aria-label`, `autoFocus`,
  `size` `sm`/`md`, `disabled`.
- `EmptyState`: the quiet centered "nothing to show" state: optional `icon`, `title`, optional
  `description` and `action` slot (pass a `Button`), `size` `sm`/`md`.
- `SegmentedControl`: one choice from a few views or modes (grid / table): the `ButtonPalette`
  row of ghost `Button`s with the chosen one `active`, as a `radiogroup` with arrow-key
  navigation; options `{ value, label?, icon?, ariaLabel? }`, `size` `sm`/`md`, `disabled`.
- `ItemCard`: a catalog item as a full-width `row` or a grid `tile` (thumbnail on top, or the
  type icon in a neutral placeholder): type icon, title, `subtitle`, `description` (3 lines),
  `badges` and `actions` slots, `owner`, `tags` (up to `maxTags`, then "+N"; `onTagClick`),
  `meta`, `onClick` with Enter/Space, `selected`, a `selectable` checkbox and an optional
  favorite star (`onFavoriteChange`). Clicks in the slots, checkbox, star and tags never reach
  `onClick`.

`ItemCard` `size` `md`/`lg` scales a tile (taller 3:2 thumbnail, larger type, four
description lines), and a tile clips with `overflow: clip` so a grid of tiles in a
height-limited scroller no longer squeezes them to their thumbnails. `Badge` `onRemove` (with
`removeLabel`, `removeDisabled`) makes a removable chip, the one `TagInput` uses. `Facets`
`children` replaces the option list under the same header and Clear, for a facet chosen through a
search field instead of a list.

`ItemCard` `banner` is a strip across the card's top edge in both layouts (above a tile's
thumbnail, above a row's content), e.g. an `ItemClassificationBar` for the item's classification.

- `PersonChip`: the one clickable way to show a person anywhere: `Avatar` + display name as ONE
  button (`name`, `avatarSrc`, `username` for the initials fallback, `size` `sm`/`md` = 16/20 px
  avatar, `onClick`, `ariaLabel` default "Show <name>'s profile", `subtitle` second line, `style`).
  Without `onClick` it is plain text. It inherits typography, so it sits inline in a sentence
  ("deleted by <PersonChip/>"); accent on hover and an accent focus ring, like a link.
- `PersonCard`: a directory entry in the `ItemCard` family, built on the same card internals: a
  large avatar in place of the thumbnail, `name`, `position`, `organization` · `site`, `skills`
  (up to `maxSkills`, default 4, then "+N" with the rest as its tooltip; `onSkillClick`),
  `onClick` with Enter/Space, `layout` `row`/`tile`, `selected`, `banner`, `ariaLabel`. Skill
  clicks never reach `onClick`.
- `ItemCard` `onOwnerClick` makes the owner a `PersonChip` button whose clicks never reach the
  card's `onClick`; without it the card is unchanged.

A `Facets` option may carry `dividerBefore`, a thin rule (`role="separator"`) drawn above
it that separates it from the options before it in the same group, for example Private / Cells /
Public, then a rule, then Shared with me. The option toggles through `onToggle` like the others.

A `Facets` option may carry `subOptions` (with `subLabel`), a second level rendered
directly beneath that option — not after the whole list — toggled through `onToggleSub` and
marked from `subSelected`.

- `Breadcrumbs`: the trail from the app's home to the current page: `items`
  `{ label, href?, icon?, hideLabel?, onNavigate? }[]`; every crumb but the last is a real link
  (plain clicks go to `onNavigate`), the last is the current page (`aria-current="page"`).
  `TbArrowBadgeRight` separators; `hideLabel` shows only the icon with the label as its name and
  tooltip; labels before the last truncate past `maxItemWidth` with the full label as a tooltip.

- `Timeline`: dated entries on a horizontal time axis in greedily packed, never-overlapping
  lanes: `entries` `{ id, label, start, end?, tone?, meta? }[]` (`start`/`end` an ISO string or
  `Date`; with `end` a bar, without it a point marker; `tone` `accent`/`info`/`warning`/`neutral`;
  `meta` joins the label and dates in the tooltip and accessible name), `onSelect(id)` /
  `selectedId`, `height` (extra lanes scroll), the visible window uncontrolled
  (`initialRange`, else fitted to the entries) or controlled (`range` + `onRangeChange`, which
  reports `{ start: Date, end: Date }`), `aria-label`, `now` (the "today" line; `null` hides it),
  `emptyTitle` / `emptyDescription`. The axis adapts from centuries to days (UTC); drag pans,
  wheel or pinch zooms about the pointer, and zoom-in / zoom-out / fit buttons sit above the axis.
  Entries are buttons in time order with one tab stop: arrow keys move (panning off-screen entries
  into view), Home / End jump, Enter selects, `+` / `-` zoom. Labels sit inside a wide bar or
  beside it, truncated before the next entry with the full text as a tooltip. Only entries near
  the view are rendered, placed with transforms. The pure parts (`packTimelineLanes`,
  `timelineTicks`, `fitTimelineSpan`, `zoomTimelineSpan`, `panTimelineSpan`) are exported too.

`Timeline` layout:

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
  timeline is 140 px.

- `Timeline` also spans short recordings and picks times: `minSpanMs` (down to a second;
  below three days the axis gains hour, minute, second and sub-second ticks and tooltips carry the
  time), `nowLabel` (the `now` line's label; default "Today", `null` for none), `onTimePick` (a
  click on the plot outside an entry reports the time under it) and `interaction: 'scrub'`
  (press-and-drag picks times, Shift+drag pans, arrow keys on the focused plot step the time from
  the `now` line).
  It also draws a density histogram: `density` (`start`, `end` and `series`, each
  `{ label, tone, counts }` with one count per equal bucket) stacks the series' bars between the
  toolbar and the axis, each bar its bucket's share of the busiest bucket in view, with the span and
  each count as its tooltip. With `density` and no entries the plot and the zoom controls render
  (no empty state, no lanes, no fit button).
- `Tray`: a panel docked to the bottom of its container, like a browser's developer tools:
  `open` / `onOpenChange`, `title`, `actions` (header controls whose clicks never toggle it),
  `height` (default 260) within `minHeight` / `maxHeight` (120–640), `storageKey` to keep the
  user's height, `aria-label`. The header bar is always there; open, the body scrolls on its own
  and is resized by dragging its top edge, or with the arrow keys, Home and End there (a
  `separator` with its value). Place it last in a flex column so the content above gives way.
- `RecordTable`: records side by side: `rows` `{ id, label?, value?, before?, dropped? }[]`, one
  column per field (nested fields as dotted paths, arrays whole), `pinned` paths first. With a
  row's `before`, added and changed fields are tinted (`--color-accent`, `--status-warning`) and
  removed ones struck through, unless `showChanges={false}`; a `dropped` row shows its reason
  across the row, dimmed. `selectedId` / `onRowClick` (click, Enter or Space), `maxCellWidth`
  (default 240; longer values are cut, with a tooltip), `empty`. The header and first column stay
  in view as it scrolls. `flattenRecord`, `recordColumns`, `cellChange` and `formatCell` are
  exported.

`RecordTable` `draggableColumns` — a column's header can be dragged out, carrying its
field path as `RECORD_FIELD_MIME` (`application/x-staresdk-record-field`, exported) and as text,
for a drop target elsewhere.

`Badge` `fill` takes a fill color of the caller's own as hex (`#RRGGBB` or `#RGB`) in place
of `color`. The text is chosen against it by the same `contrastText()`;
`outline` uses it for the border and text; a value that is not hex falls back to `color`.

## App shell

Each takes its data as props, so the SDK
never depends on a router, an app context, or an API client; the host app keeps that wiring.

- `AppCard`: the landing-page app tile (icon, uppercase label, description; 180 × 160 glass tile
  with a hover lift; when `disabled`, dimmed with no link and its `disabledTooltip` shown in a
  `Tooltip` on hover or focus). Which apps a user may see is the
  host's concern.
- `HomeButton`: the header "Home" link.
- `AppCard` and `HomeButton` render real links (`href`), so Ctrl/⌘-click still opens a new tab;
  pass `onNavigate(href)` to route a plain click through your router.
- `AssistantButton`: `{ open, onToggle }`, a `ToolbarButton`.
- `ClassificationBanner`: `{ enabled, text, background, color }`: fixed top and bottom strips
  above everything; reserve `BANNER_HEIGHT_PX` via `--banner-height`.
- `ClockBadges`: `{ clocks }`: ticking header clocks with a width staircase. `null` means "not
  known yet" and renders nothing (no default clock flashes during a page change); `[]` means none.
- `Avatar`: circular avatar; pass a resolved `src`. Missing or failing images fall back to a
  designed initials circle.
- `PageHeader` accepts `portalTarget` to render the bar into an app-shell slot (keeping it full
  width beside docked panels) while an in-flow spacer reserves its footprint.
- `Disclosure` (inline expander) and `VirtualList` (windowed list) are also here.
- `ResizableSidePanel`: a panel at the `side` of a flex row whose width the user drags
  or moves with the arrow keys, held as a percentage of the row (`defaultPercent`, `minPercent`,
  `maxPercent`) and kept in `localStorage` under `storageKey`. `handleLabel` names the handle.
- `AgentActivity`: the agents an assistant turn runs, live: a row per agent with its
  state (Working, Done, Failed) and current step, opening to its steps and the last lines of its
  streamed thinking; it folds into its `summary` line while the answer streams.

## Optional entry points

These components live behind their own subpaths, so the main entry never loads their heavy optional
peer dependencies:

| Import | Component | Optional peers |
|--------|-----------|----------------|
| `@kineticlogic/staresdk/chart` | `TimeSeriesChart` — compact line chart over time (uPlot canvas); colors and fonts resolved from tokens and re-resolved on theme change, series pick a `tone`, legend shows values under the cursor | `uplot` (also import `uplot/dist/uPlot.min.css`) |
| `@kineticlogic/staresdk/code-editor` | `CodeEditor` — CodeMirror 6 JSON/HTML/text editor, token-themed, with parse and caller-supplied diagnostics and caller-supplied completions | `@codemirror/{state,view,commands,language,lang-json,lang-html,lint,autocomplete}`, `@lezer/highlight` |
| `@kineticlogic/staresdk/graph-view` | `GraphView` — a graph of nodes and links, as a network to analyze or a directed graph in layers (lineage, provenance, dependencies), drawn on the GPU (deck.gl) so tens of thousands of nodes stay interactive: nodes as circles or as icons from the caller's sprite sheet (`icons`, the one its map uses), data colors on nodes and links or a theme `tone`, a `sublabel` under a node's label, link `label`s, `directed` links ending in an arrowhead, `ended` links dashed, `dimmed` to fade rows outside a range, `layout` `network` (force-directed, settling in short slices that wait while the user holds the pointer down) or `hierarchy` (layers along link direction, top to bottom or left to right, up to 2,000 nodes) or `rings` (by distance from `centerId`), nodes that stay keep their place, nodes the user drags stay where they are put (`positions`/`onMove`), controlled multi-selection (`selectedIds`/`onSelect`; Shift, Ctrl or ⌘ toggles; Shift and a drag, or `tool="box"`, selects a box) in the caller's `selectionColor`, `onLinkClick` and `onNodeMenu`, labels where there is room up to 1,500 nodes and on selected ones above, a `ref` with `zoomBy`, `fit` and `toPng` (the whole graph or the view, with an optional legend, given as items or as a function of the node ids in the picture), and a `placeholder` for the empty, loading or error state | `@deck.gl/core`, `@deck.gl/layers`, `d3-force`, `@dagrejs/dagre` |
| `@kineticlogic/staresdk/flow-canvas` | `FlowCanvas` — editable drag-and-drop flow: React Flow with every color variable on tokens, consumer-supplied node renderers, a palette (drag a step on or press Enter on it; `onDropNode(type, position)`; an item's optional `group` lists it under a quiet uppercase section heading, groups in first-appearance order, ungrouped items without one), `isValidConnection`, zoom/fit controls, optional minimap, Delete removes the selection, `readOnly` | `@xyflow/react` (also import `@xyflow/react/dist/style.css`) |
| `@kineticlogic/staresdk/map-view` | `MapView` — MapLibre GL map of points, polylines and polygon `areas`, styled as the offline basemap (theme- and look-aware: glowing borders and selection ring, no vice scanlines) or drawn over the app's own MapLibre `basemap` style, with selection, fit-to-points and parent-driven `fitTo` | `maplibre-gl` (also import `maplibre-gl/dist/maplibre-gl.css`) |
| `@kineticlogic/staresdk/windows` | `WindowLayout` — an app's windows tiled and stacked around one main window (drag a tab onto an edge to tile, onto a tab strip to stack), pane windows popped out to a same-origin browser window that shares the page's React tree and memory, a map-window limit, `visible` passed to each window so a hidden map can drop its layers, and the layout reported through `onLayoutChange` and restored from `saved`. Under a strict CSP the pop-out page carries its own `<meta property="csp-nonce">`, which styles the copied sheets. Overlays opened inside a popped-out window (popovers, menus, dialogs, tooltips) render in that window. `marking` puts the classification banner at the top and bottom of a popped-out window, its layout between the bars. A kind's `initialSize` sets its window's starting size along the split it opens into ; `{ edge }` places a window along one edge of the whole layout. A kind's `onCloseRequest` may refuse its tab's close, keeping the window where it is. A pane kind with `instances` opens one window per key the app passes to `open` (`{ key, title }`), such as a table per layer, `windowIds(kind)` lists a kind's open windows, `isPoppedOut(id)` says whether one is popped out, and a kind's `titleOf` keeps its tabs' titles current. A confirm asked from a popped-out window opens in that window. `initialSize` also takes a percentage of the layout's width (`'20%'`) for a window that opens beside. A closed window's space goes to the main window, and every other window keeps its size. A window opened beside the others takes its space from the main window too | `dockview-react` (also import `dockview-react/dist/styles/dockview.css`) |
| `@kineticlogic/staresdk/notebook-output` | `NotebookOutput` — one Jupyter (nbformat 4) cell output: stream text, an error, or a display's richest MIME representation: a Vega-Lite chart (expressions interpreted, so no `unsafe-eval`), GeoJSON on a `MapView` with its table, a Table Schema table in a `DataTable` with the rows it shows of the total, PNG/JPEG/SVG images, sanitized HTML, Markdown, JSON, plain text | `vega`, `vega-lite`, `vega-embed`, `vega-interpreter`, `dompurify`, `maplibre-gl` (set up as for `MapView`) |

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
relative to its own module and a bundle breaks that. With Vite:

```ts
import { setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
setWorkerUrl(maplibreWorkerUrl)
```
