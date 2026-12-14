// The guide's pages, in reading order. Each `file` is a page source in `docs/src/` and is built to
// the same name in `docs/`. The side menu, the previous/next links and the search index follow
// this order.
export interface GuidePage {
  file: string
  /** Name in the side menu and the previous/next links. */
  title: string
  /** Listed under the menu's "Components" label. */
  components?: boolean
}

export const PAGES: GuidePage[] = [
  { file: 'index.html', title: 'Overview' },
  { file: 'getting-started.html', title: 'Getting started' },
  { file: 'foundations.html', title: 'Foundations' },
  { file: 'actions-and-controls.html', title: 'Actions and controls', components: true },
  { file: 'forms-and-input.html', title: 'Forms and input', components: true },
  { file: 'overlays-and-menus.html', title: 'Overlays and menus', components: true },
  { file: 'navigation-and-layout.html', title: 'Navigation and layout', components: true },
  { file: 'data-display.html', title: 'Data display', components: true },
  { file: 'status-and-feedback.html', title: 'Status and feedback', components: true },
  { file: 'maps-and-charts.html', title: 'Maps and charts', components: true },
  { file: 'reference.html', title: 'Reference' },
]
