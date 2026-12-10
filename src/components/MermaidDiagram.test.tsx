// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act, type ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const SVG = '<svg id="m" viewBox="0 0 900 300" style="max-width: 900px;"><title>diagram</title></svg>'
const initializeMock = vi.fn()
const renderMock = vi.fn(async () => ({ svg: SVG }))
vi.mock('mermaid', () => ({ default: { initialize: initializeMock, render: renderMock } }))

import { MermaidDiagram } from './MermaidDiagram.js'
import { DARK_THEME } from '../styles/chromeTheme.js'

const DEBOUNCE_MS = 400
const CONFIRM_MS = 600

async function render(ui: ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => { root.render(ui) })
  return { container, unmount: () => { act(() => root.unmount()); container.remove() } }
}

async function settle(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms) })
  // The d3-zoom and d3-selection chunks load after the svg mounts.
  await act(async () => { await vi.dynamicImportSettled() })
}

describe('MermaidDiagram', () => {
  const cleanups: Array<() => void> = []
  afterEach(() => {
    cleanups.splice(0).forEach((fn) => fn())
    renderMock.mockClear()
    initializeMock.mockClear()
    vi.useRealTimers()
  })

  describe('view', () => {
    it('mounts the diagram at its natural size with zoom in, zoom out and fit controls', async () => {
      vi.useFakeTimers()
      const { container, unmount } = await render(<MermaidDiagram code="flowchart LR; A-->B" />)
      cleanups.push(unmount)
      await settle(DEBOUNCE_MS)
      const svg = container.querySelector('.mermaid-diagram svg#m') as SVGSVGElement
      expect(svg.getAttribute('width')).toBe('900')
      expect(svg.getAttribute('height')).toBe('300')
      expect(svg.style.maxWidth).toBe('none')
      const labels = Array.from(container.querySelectorAll('[role="toolbar"] button')).map((b) => b.getAttribute('aria-label'))
      expect(labels).toEqual(['Zoom in', 'Zoom out', 'Fit to view'])
    })

    it('scales the content with a compositor-safe transform when zoomed in', async () => {
      vi.useFakeTimers()
      const { container, unmount } = await render(<MermaidDiagram code="flowchart LR; A-->B" />)
      cleanups.push(unmount)
      await settle(DEBOUNCE_MS)
      const content = container.querySelector('.mermaid-diagram > div') as HTMLDivElement
      const before = content.style.transform
      await act(async () => { (container.querySelector('[aria-label="Zoom in"]') as HTMLButtonElement).click() })
      expect(content.style.transform).toMatch(/^translate\(.*\) scale\(.*\)$/)
      expect(content.style.transform).not.toBe(before)
    })

    it('shows no zoom controls when the diagram has no size to zoom', async () => {
      vi.useFakeTimers()
      renderMock.mockResolvedValueOnce({ svg: '<svg id="m"><title>diagram</title></svg>' })
      const { container, unmount } = await render(<MermaidDiagram code="flowchart LR; A-->B" />)
      cleanups.push(unmount)
      await settle(DEBOUNCE_MS)
      expect(container.querySelector('svg#m')).not.toBeNull()
      expect(container.querySelector('[role="toolbar"]')).toBeNull()
    })
  })

  describe('errors', () => {
    it('shows the caller error in place of the default once a failure is confirmed', async () => {
      vi.useFakeTimers()
      renderMock.mockRejectedValueOnce(new Error('Parse error'))
      const { container, unmount } = await render(<MermaidDiagram code="not a diagram" renderError={(m) => <p data-testid="err">{m}</p>} />)
      cleanups.push(unmount)
      await settle(DEBOUNCE_MS)
      expect(container.querySelector('[data-testid="err"]')).toBeNull()
      await settle(CONFIRM_MS)
      expect(container.querySelector('[data-testid="err"]')?.textContent).toBe('Parse error')
    })
  })

  describe('chart colours', () => {
    it('gives pie slices and xychart series the chart tones in order', async () => {
      vi.useFakeTimers()
      const { unmount } = await render(<MermaidDiagram code="pie; &quot;a&quot; : 1" />)
      cleanups.push(unmount)
      await settle(DEBOUNCE_MS)
      const config = initializeMock.mock.calls[0][0] as { themeVariables: Record<string, unknown> & { xyChart: { plotColorPalette: string } } }
      expect(config.themeVariables.pie1).toBe(DARK_THEME.colorAccent)
      expect(config.themeVariables.pie2).toBe(DARK_THEME.statusInfo)
      expect(config.themeVariables.pie7).toBe(DARK_THEME.colorAccent)
      expect(config.themeVariables.xyChart.plotColorPalette.split(',')[0]).toBe(DARK_THEME.colorAccent)
    })
  })
})
