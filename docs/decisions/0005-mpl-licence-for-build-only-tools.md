# 0005. MPL-2.0 is allowed for build-only tools

- **Status:** accepted
- **Date:** 2026-12-14
- **Issue:** #68

## Context

The Kinetic Logic standard allows only permissive, MIT-compatible licences for every component a
project ships or builds with. `lightningcss` and its platform binaries, which Vite uses to process
CSS for the component guide and the demo, are MPL-2.0: file-level copyleft, not on the standard's
banned list, but not permissive either. Nothing from them is included in the published package.

## Decision

- MPL-2.0 is on stareSDK's licence allowlist for packages used only at build time
  (`devDependencies` and their dependencies) that are never included in `dist/` or the published
  tarball.
- An MPL-2.0 package in `dependencies` or `peerDependencies`, or bundled into `dist/`, is not
  allowed.
- A dual-licensed package is allowed when one of its licences is on the allowlist.

## Alternatives considered

- Pinning Vite to a version without `lightningcss`: holds back a maintained build tool and its
  security fixes to avoid a licence that places no obligation on the published package.
- Replacing Vite for the guide build: a larger change for the same outcome.

## Consequences

The licence check distinguishes build-only packages from shipped ones. Modifying an MPL-2.0
package's source files, which would oblige us to publish those changes, stays out of bounds.
