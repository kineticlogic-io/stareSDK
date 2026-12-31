# Contributing to stareSDK

Open an issue before starting anything larger than a small fix, so we can agree on the approach.

## Setup

You need Node 22.

```sh
npm install --legacy-peer-deps
npm run docs            # rebuilds the component guide in docs/
npm run check           # licenses, types, lint and tests
npm run build
npm run check:generated # fails when the committed guide is out of date
```

Run the last three before opening a pull request. CI runs them too.

## Guidelines

- **Props only.** Components take data, callbacks and state as props. They never import a router, an app
  context or an API client.
- **Use the design tokens.** Colors, fonts, spacing and shadows come from `var(--token-name)`, or from
  `chromeTheme.ts` in canvas and WebGL code. The lint fails on raw color values.
- **Keep heavy dependencies optional.** A component that needs one gets its own subpath entry, and
  nothing in `src/index.ts` imports it.
- **Work under a strict CSP.** Set runtime styles through CSSOM, and give any `<style>` element the
  page's nonce. See [docs/CSP.md](docs/CSP.md).
- **Extend before adding.** Check whether an existing component can do the job with a new prop.
- **Test behavior.** Each component has one test file, next to it.
- **Update the guide.** Change the live example in `docs/src/` with the component, run `npm run docs`, and
  commit the result. Do not edit the built files in `docs/`.
- **Use permissive dependencies.** If a dependency changes, run `npm run notice` and commit `NOTICE`.

The reasons behind the main design choices are in [docs/decisions](docs/decisions/).

## Releasing

stareSDK follows Semantic Versioning. While the major version is 0, a breaking change bumps the minor
version and anything else the patch.

1. Bump `version` in `package.json`, then run `npm install --legacy-peer-deps` and `npm run docs`.
2. Add the changes to `CHANGELOG.md`.
3. Merge to `main`. The `publish` workflow publishes to npm, tags the commit and creates the GitHub release.

Never unpublish a broken version. Release a fix and deprecate the broken one.
