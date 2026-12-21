# stareSDK conventions

The full text of stareSDK's own rules. Each rule has the same name as its short form in
`CLAUDE.md`. The Kinetic Logic rules every project follows are in `STYLE-GUIDE.md` in
`kineticlogic-io/engineering-standards`; this file holds only the rules that are stareSDK's own.
When a rule here and its short form differ, fix both in the same change.

How an app built on stareSDK should look and behave is `DESIGN-CONTRACT.md`, which ships with the
package. This file is about how stareSDK itself is written.

## stareSDK rules

- **Props only.** Every component takes its data, callbacks and state as props. Nothing in the
  package depends on an app context, a router or an API client: those differ from app to app, and
  a component that reaches for one works in exactly one app. Navigation is a real `href` plus an
  optional `onNavigate(href)` so a host router can take a plain click while Ctrl/⌘-click still
  opens a new tab. The package's own contexts (`ThemeProvider`, `ToastProvider`, `DockProvider`)
  are library state, not app state. See ADR 0002.
- **Tokens only.** Chrome colours, fonts, radii, shadows and spacing come from the design tokens:
  `var(--token-name)` from `styles.css` in CSS and inline styles, and the `chromeTheme.ts` theme
  objects (`DARK_THEME`, `LIGHT_THEME`, `themeFor(name, look)`) in JS render paths such as canvas
  and WebGL, which cannot read CSS custom properties. Calling `getComputedStyle` from a render path
  to recover a token is forbidden: it forces style recalculation on every frame and silently
  returns stale values across a theme change. `eslint/colorLiteralGate.js` fails the lint on a raw
  hex, `rgb()` or `rgba()` literal. The palette-source files listed in ADR 0001 are where the token
  values themselves are written, and are the only files the gate exempts; anywhere else, a genuine
  domain colour is a per-site `eslint-disable-next-line no-restricted-syntax -- <reason>`. Map,
  track and data-viz colours carry meaning and stay the same in every theme.
- **Highlights are a neutral lift.** Selected, highlighted, open and on states use the opaque
  `--highlight-bg` / `--highlight-bg-strong` tokens with `--highlight-fg` for an on button's icon
  and label, never a translucent accent wash or an accent outline. The accent stays for primary
  buttons, the selected tab's underline, focus and titles; a coloured glass pane over the content
  reads as noise and fights the map's own colours. A look may set the three tokens to its own
  shipped style.
- **Strict CSP.** stareSDK works under `style-src 'self' 'nonce-…'` with no `'unsafe-inline'`
  ([W3C Content Security Policy Level 3](https://www.w3.org/TR/CSP3/)), because the apps that use
  it run under that policy. Static CSS ships in `styles.css`. Runtime styles are set through CSSOM
  (`element.style.x = …`), and the only `<style>` elements created at runtime carry the page's
  nonce (`getCspNonce()`/`setCspNonce()` in `src/csp/cspNonce.ts`). Outside markup is mounted with
  `mountSvg` or `mountHtml`, which apply its `style` attributes through CSSOM; they make
  already-safe markup work under the policy and are not sanitisers. See ADR 0003.
- **Optional peers stay optional.** Runtime dependencies are `peerDependencies`, so an app controls
  the installed versions and never gets a second copy. Heavy ones (MapLibre, React Flow, uPlot,
  CodeMirror, Vega, Mermaid) are optional: a component that needs one is exported from its own
  subpath entry (`src/<entry>.ts`, listed in `package.json` `exports`), and nothing reachable from
  `src/index.ts` imports it statically, so an app that never renders that component never installs
  or loads it. Mermaid is the one optional peer reachable from the main entry, and only through the dynamic
  `import()` in `mermaidRender.ts`, which runs when a diagram renders. Every
  peer is also a `devDependency` so the tests and the guide build. See ADR 0004.
- **One public surface.** `src/index.ts` is a flat list of re-exports, with no re-aliasing or
  re-shaping, so every public name has one source module and one name. The public API is
  `src/index.ts`, the subpath entries, `styles.css` and the tokens, and it follows Semantic
  Versioning (see `docs/RELEASE.md`). A change to a component's props, tokens or behaviour updates,
  in the same change: its section of `README.md`, `DESIGN-CONTRACT.md` where the contract names the
  component, and its live example in `docs/src/`.
- **Generated guide.** The component guide's pages (`docs/*.html`, one per entry in
  `docs/build/pages.ts`) and `docs/assets/` are built from `docs/src/` by `npm run docs`, and the vaporwave showcase at `docs/vaporwave/` from
  `demo/vaporwave/` by `npm run demo:vaporwave:build`. Both outputs are committed because GitHub
  Pages serves them from `docs/`. Edit the sources and rebuild in the same change; a hand edit to
  the output is lost on the next build. `npm run check:generated` rebuilds both and fails when
  the result differs from what is committed; CI runs it on every pull request.
- **Licences.** `scripts/licenses.mjs` checks every package in `package-lock.json` against the
  allowlist: permissive licences for packages an app installs with stareSDK (peer dependencies and
  their dependencies), plus MPL-2.0 for build-only packages (ADR 0005). It also checks that
  `NOTICE` matches the lockfile; `npm run notice` regenerates it. Both checks run in `npm run check`.
- **OS-neutral scripts.** Build and release steps are Node scripts (`scripts/*.mjs`) using Node's
  `fs` and `child_process` APIs, never shell commands, because the package is built on Linux,
  macOS and Windows hosts alike.
