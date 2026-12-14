# 0002. Components take their data as props

- **Status:** accepted
- **Date:** 2026-12-14
- **Issue:** #68

## Context

stareSDK serves several apps (OpenStare, OpenTrack and others), each with its own router, state
and API client. A component that reaches into one of those works in one app only, and moving it
into the SDK would drag that app's wiring with it.

## Decision

- Every component takes its data, callbacks and state as props.
- No component imports or reads an app context, a router or an API client.
- Navigation is a real `href` plus an optional `onNavigate(href)`, so modified clicks still open
  a new tab and a host router can take a plain click.
- The package's own providers (`ThemeProvider`, `ToastProvider`, `DockProvider`) hold library
  state only.

## Alternatives considered

- Adapter interfaces for routing and data that each app implements: more surface to version and
  document, for components that only need values and callbacks.

## Consequences

Apps keep their wiring in thin wrappers around SDK components. A component that seems to need app
state is split: the presentational part in the SDK, the wiring in the app.
