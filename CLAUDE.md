# stareSDK

`@kineticlogic/staresdk`: Kinetic Logic's shared React UI library (components, design tokens,
themes and looks) for mission and geospatial applications. It is a published npm package, not an
app: it has no router, no app state, no API client and no backend.

## This project

- **Stack:** TypeScript and React 19, built with `tsc`; Vitest with jsdom; ESLint; Vite for the
  component guide and the demo only.
- **Layout:** `src/` the package (`components/`, `styles/` tokens and themes, `theme/`, `csp/`,
  `internal/`, `units/`; one `src/<entry>.ts` per subpath export); `eslint/` the shared
  colour-literal gate, published with the package; `docs/src/` the component guide's source and
  `docs/build/` its page build, built into `docs/` (GitHub Pages); `demo/vaporwave/` the look's
  showcase site, built into `docs/vaporwave/`; `scripts/` build and release checks;
  `DESIGN-CONTRACT.md` the contract for apps built on the package.
- **Quality gate:** from the repo root, on any host with Node 22:
  `npm ci --legacy-peer-deps && npm run check && npm run build && npm run check:generated`.
- **Releases:** follow `docs/RELEASE.md` exactly.
- **Installed base:** the published npm versions that OpenStare, OpenTrack and other apps pin. The
  public API (`src/index.ts`, the subpath entries, `styles.css`, the tokens) follows Semantic
  Versioning.

Full text and rationale for every Kinetic Logic rule below: `STYLE-GUIDE.md` in
`kineticlogic-io/engineering-standards`. This project's own rules: `docs/CONVENTIONS.md`.

## How we work

- Anything beyond a trivial fix starts from a GitHub issue with goal and acceptance criteria.
- Plan before work that touches more than a few files or crosses a component boundary. A decision
  that constrains future work becomes an ADR in `docs/decisions/NNNN-title.md`.
- Run the quality gate before committing and again on the commit that merges. It may be the only
  check a change gets.
- Commits: `feat|fix|refactor|test|docs|chore(#issue): ...`. No docs-only status commits.
- Never redeploy while someone may be testing.

## Hard rules

- **Enterprise bar:** "would this ship in a paid enterprise product?" No placeholder copy, no dead
  controls, and every empty, error and loading state handled.
- **No unprompted UI controls:** never add a button, menu item, toggle or feature copy unless
  asked. Removing an unrequested control is always in scope.
- **Hardware neutral:** never assume one OS, CPU architecture or class of machine in code, defaults,
  docs or deployment. Published images are multi-arch (`linux/amd64,linux/arm64`).
- **Standards-based data:** handle every format through its published standard (STAC, NITF, MISB,
  GeoTIFF/COG, OGC…), never provider names, prefixes or filename conventions. Open choices go in
  admin-editable config. Cite the standard (document, version, URL) in code that implements it.
- **Licences:** only permissive dependencies (never GPL/LGPL/AGPL/SSPL/BUSL/Elastic/proprietary).
  `NOTICE` is generated (`npm run notice`), never hand-edited, and regenerated with any
  dependency change.
- **Contracts:** an API, index or wire format has one ICD, updated in the same change as its code.
  Generated artifacts (specs, types, lockfiles) are committed and regenerated with their source.
- **AI features:** OpenAI-compatible chat completions only, no provider-specific code, no assumed
  internet. Nothing volatile in the system prompt or tool definitions; per-turn values go with the
  latest user message.

## stareSDK rules

- **Props only:** components take their data as props, never an app context, router or API client.
- **Tokens only:** chrome colours and fonts come from the design tokens: `var(--…)` in styles, the
  `chromeTheme.ts` theme objects in JS render paths. Never `getComputedStyle` in a render path.
  New raw colour literals go only in the palette-source files.
- **Neutral highlights:** selected, open and on states use the opaque `--highlight-bg`,
  `--highlight-bg-strong` and `--highlight-fg` tokens, never a translucent accent wash or an accent
  outline.
- **Strict CSP:** no inline `<style>` or `style` attribute markup at runtime; styles go through
  CSSOM, `mountSvg`/`mountHtml`, or a `<style>` carrying the page's nonce.
- **Optional peers stay optional:** a component that needs an optional peer dependency lives behind
  its own subpath entry, and nothing reachable from `src/index.ts` imports that peer.
- **One public surface:** `src/index.ts` is a flat list of re-exports, with no re-aliasing or
  re-shaping. A change to a component's props, tokens or behaviour updates `README.md`,
  `DESIGN-CONTRACT.md` where it applies, and the guide in `docs/src/`, in the same change.
- **Generated guide:** the guide pages `docs/*.html`, `docs/assets/` and `docs/vaporwave/` are built by
  `npm run docs` and `npm run demo:vaporwave:build`; never edit them by hand.
- **OS-neutral scripts:** build and release steps are Node scripts, never shell commands.

## Lean code

- **Open source first:** don't write custom code for a job a supported, permissively licensed
  component already does. Configure it, and name the alternatives ruled out in the issue.
- **Delete, don't suppress:** remove unused code. Never silence an unused or dead-code lint to keep
  it, and remove a function, method or route with its last caller.
- **Narrowest visibility:** nothing is public or exported beyond what its callers need.
- **One of each:** one test file per component, one doc per topic, one helper per job, one
  component per flow. Extend the existing one, never copy it. Variants are a `mode` or table entry.
- **Versions are tables:** a versioned format has one implementation reading a per-version table.
- **Short functions:** a short list of named steps, about 100 lines at most. Inputs that travel
  together are one type.
- **Handle every error:** propagate it, log what failed, or give a one-line reason nothing is lost.
- **Comments say what the code does now:** no dates, ticket ids, "previously" or review history.
- **No scaffolding:** no one-shot scripts, backups or "for reference" files. No compatibility path
  for older versions of our own code or data unless "Installed base" names one.
- **Tests check behaviour, never source text.** A ban a linter can express is a lint rule.
- **Lint exceptions are per-site with a written reason,** never a wider allowlist. New lint rules
  go in at error level.

## This file

Rules only: no status, history or rationale. A rule's full text lives once, under the same name,
in the style guide or `docs/CONVENTIONS.md`. A change that alters a pattern updates both.
