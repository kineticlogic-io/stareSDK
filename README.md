# stareSDK

[![npm](https://img.shields.io/npm/v/@kineticlogic/staresdk)](https://www.npmjs.com/package/@kineticlogic/staresdk)
[![CI](https://github.com/kineticlogic-io/stareSDK/actions/workflows/ci.yml/badge.svg)](https://github.com/kineticlogic-io/stareSDK/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

React components for operations consoles, map tools and other data-heavy apps. stareSDK gives you the
tables, panels, timelines, maps and charts those apps need, in one consistent dark and light design.

![A console built with stareSDK: a playback timeline above a live chart](media/console.png)

**[Component guide](https://kineticlogic-io.github.io/stareSDK/)** ·
**[Live demo](https://kineticlogic-io.github.io/stareSDK/vaporwave/?look=standard)** ·
**[Changelog](CHANGELOG.md)**

## Why stareSDK

- **Built for dense screens.** Controls are compact by default, and tables stay fast with long lists.
- **Maps and time are included.** Map views, playback timelines, charts and graphs share the same theme.
- **It fits your app.** Components take data as props. Routing, state and data fetching stay yours.
- **You load what you use.** Map, chart, graph and editor views are separate imports with optional dependencies.
- **It runs in locked-down environments.** It works under a strict Content Security Policy and fetches no
  fonts or scripts of its own.

[OpenTrack](https://github.com/kineticlogic-io/OpenTrack) is built with it.

## Install

```sh
npm install @kineticlogic/staresdk react react-dom react-icons framer-motion react-markdown remark-gfm \
  remend mdast-util-find-and-replace @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

## Quick start

Import the stylesheet once, wrap your app in the providers, and use the components:

```tsx
import '@kineticlogic/staresdk/styles.css'
import { Badge, Button, ThemeProvider, ToastProvider, useToast } from '@kineticlogic/staresdk'

function Status() {
  const { toast } = useToast()
  return (
    <>
      <Badge color="success">Online</Badge>
      <Button variant="primary" onClick={() => toast({ variant: 'success', message: 'Feed restarted' })}>
        Restart feed
      </Button>
    </>
  )
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <Status />
      </ToastProvider>
    </ThemeProvider>
  )
}
```

The [getting started guide](https://kineticlogic-io.github.io/stareSDK/getting-started.html) covers
theming and page layout.

## Optional views

Install the extra packages only for the views you use:

| Import from `@kineticlogic/staresdk/…` | For | Install |
|---|---|---|
| `map-view` | Maps | `maplibre-gl` |
| `chart` | Time series | `uplot` |
| `graph-view` | Networks and lineage | `@deck.gl/core @deck.gl/layers d3-force @dagrejs/dagre` |
| `flow-canvas` | Flow editors | `@xyflow/react` |
| `code-editor` | JSON, HTML and text editing | `@codemirror/*` and `@lezer/highlight` |
| `windows` | Tiled and pop-out windows | `dockview-react` |
| `notebook-output` | Jupyter cell output | `vega vega-lite vega-embed vega-interpreter dompurify maplibre-gl` |

Mermaid diagrams in Markdown need `mermaid d3-zoom d3-selection`.

## Documentation

- [Component guide](https://kineticlogic-io.github.io/stareSDK/): every component live, with its code and props
- [Component notes](docs/COMPONENTS.md): behavior details, and setup for the optional views
- [Theming](docs/THEMING.md): design tokens, dark and light themes, and the alternative looks
- [Design contract](DESIGN-CONTRACT.md): how to lay out a page and which component to use
- [Content Security Policy](docs/CSP.md): running under a strict policy

## Contributing

Bug reports and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains the setup and
checks.

## License and support

[MIT](LICENSE) © 2026 [Kinetic Logic](https://github.com/kineticlogic-io). For consulting or support,
email [admin@kineticlogic.io](mailto:admin@kineticlogic.io).
