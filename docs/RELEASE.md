# Releasing stareSDK

A release is a merge to `main` that changes `version` in `package.json`. The `publish` workflow
does the rest. A merge that keeps the version publishes nothing.

## Choose the version

stareSDK follows Semantic Versioning (`X.Y.Z`, never a fourth part). The public API is
`src/index.ts`, the subpath entries in `package.json` `exports`, `styles.css` and the design
tokens.

- While the major version is `0`, a change that breaks the public API bumps the minor version
  (`0.Y.0`); anything else bumps the patch.
- From `1.0.0`, a breaking change bumps the major, a backwards-compatible feature the minor, and a
  fix the patch.
- A version with a prerelease part (`X.Y.Z-rc.N`) is published under the npm `next` tag and
  marked a prerelease on GitHub. Development builds (`X.Y.Z-dev.N`) are never merged to `main`,
  because every version that reaches `main` is published.

## In the release PR

1. Bump `version` in `package.json` and run `npm install --legacy-peer-deps` so
   `package-lock.json` carries the same version.
2. Update `README.md` and `DESIGN-CONTRACT.md` for every change in the release.
3. Rebuild the guide with `npm run docs` (it shows the version) and, if the vaporwave look or demo
   changed, `npm run demo:vaporwave:build`. Commit the output.
4. If a dependency changed, run `npm run notice` and commit `NOTICE`.
5. Run the quality gate from `CLAUDE.md`.

## After the merge

The `publish` workflow (`.github/workflows/publish.yml`) runs on the merge commit:

1. If npm does not have the version yet, it runs `npm ci`, the supply-chain scan
   (`npm audit signatures`) and `npm run check`, then publishes with npm trusted publishing (OIDC)
   and provenance. No token is stored.
2. It tags the merge commit `v<version>` and creates the GitHub release with generated notes and
   the release's SBOMs (`staresdk-<version>.cdx.json`, CycloneDX, and `staresdk-<version>.spdx.json`,
   SPDX) attached. A release without both SBOMs is incomplete.
3. It waits until npm reports the merge commit as the version's `gitHead`.

The `release-sync` workflow then checks, after every publish run and daily, that every npm version
has a GitHub release tagged on the commit npm built it from, and every GitHub release is on npm.

## When a release fails

- **Publish failed before `npm publish`:** fix on a new PR that keeps the same version; its merge
  publishes it.
- **Published, but the tag or release is missing:** create the release by hand on the commit npm
  reports as `gitHead` (`npm view @kineticlogic/staresdk@<version> gitHead`), then re-run
  `release-sync`.
- **A published version is broken:** never unpublish. Release a fixed patch version and deprecate
  the broken one with `npm deprecate`.
