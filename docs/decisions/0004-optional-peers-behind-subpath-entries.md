# 0004. Optional peer dependencies sit behind subpath entries

- **Status:** accepted
- **Date:** 2026-12-14
- **Issue:** #68

## Context

Some components need large libraries (MapLibre, React Flow, uPlot, CodeMirror, Vega, Mermaid).
Most apps use few of them. If the main entry imported them, every app would have to install and
bundle all of them.

## Decision

- Runtime dependencies are `peerDependencies`, so the app controls the installed version and
  never gets a second copy. Every peer is also a `devDependency` for the tests and the guide.
- A large peer is optional (`peerDependenciesMeta`), and a component that needs it is exported from
  its own subpath entry (`src/<entry>.ts` and a matching `exports` entry in `package.json`).
- Nothing reachable from `src/index.ts` imports an optional peer statically. Mermaid, which
  `MDText` renders inline, is loaded only by a dynamic `import()` when a diagram renders.

## Alternatives considered

- Separate packages per heavy component: more packages to version and publish in step, for the
  same effect subpath exports already give.
- Bundling the libraries: duplicate copies in apps that use them directly, and no control over
  their versions.

## Consequences

Adding a component with a heavy dependency means adding a subpath entry, its `exports` and build
outputs, and a row in the entry-point table of `docs/COMPONENTS.md`.
