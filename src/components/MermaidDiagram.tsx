/**
 * MermaidDiagram — one Mermaid diagram, rendered through `renderMermaid()` (the hardened entry
 * point) and shown in a pan-and-zoom view. MDText renders every ```mermaid fence with it, and an
 * app renders a diagram that arrives whole (an assistant tool result) with it too.
 *
 * Rendering: the render waits `MERMAID_DEBOUNCE_MS` after the last `code` change, because a
 * streaming message changes `code` on nearly every token. A failed render is shown only after
 * `MERMAID_ERROR_CONFIRM_MS` with no newer `code`, so a half-streamed fence never flashes an error.
 * A success shows at once.
 *
 * View: the diagram keeps its natural size, so its text stays legible. It opens at that size,
 * or scaled down to fit the width but never below `MIN_OPEN_SCALE`; a chart (pie, xychart),
 * whose labels are large, opens fitted to the width. Drag pans; ctrl/cmd + wheel and a trackpad
 * pinch zoom (a plain wheel scrolls the page); double-click zooms in. FlowCanvas's zoom in, zoom
 * out and fit buttons sit under the view, clear of the diagram. Panning and zooming is d3-zoom,
 * loaded with mermaid only when a diagram renders.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { TbAlertTriangle, TbFocusCentered, TbLoader2, TbZoomIn, TbZoomOut } from 'react-icons/tb'
import type { ZoomBehavior, ZoomTransform } from 'd3-zoom'
import type { Selection } from 'd3-selection'
import { Button } from './Button.js'
import { useTheme } from '../theme/useTheme.js'
import { renderMermaid, type MermaidResult } from './mermaidRender.js'
import { mountSvg } from '../csp/cspNonce.js'

const MERMAID_DEBOUNCE_MS = 400
const MERMAID_ERROR_CONFIRM_MS = 600
/** The smallest scale a diagram opens at; below it the text is too small to read. */
const MIN_OPEN_SCALE = 0.75
/** The tallest the view grows before the diagram pans inside it. */
const MAX_VIEW_HEIGHT = 480
/** Mermaid's `aria-roledescription` for the charts that open fitted to the width. */
const CHART_ROLES = new Set(['pie', 'xychart'])
const SCALE_EXTENT: [number, number] = [0.2, 4]
const ZOOM_STEP = 1.4

export interface MermaidDiagramProps {
  /** Mermaid source, starting with its header line (`flowchart TD`, `pie`, …). */
  code: string
  /** Replaces the default inline error (the message above the diagram's source). */
  renderError?: (message: string) => ReactNode
}

/** Renders `code` for the current theme and look, debounced, with failures confirmed. */
function useMermaidRender(code: string): MermaidResult | null {
  const { theme, look } = useTheme()
  const [result, setResult] = useState<MermaidResult | null>(null)

  useEffect(() => {
    let cancelled = false
    let confirmTimer: ReturnType<typeof setTimeout> | null = null
    const debounceTimer = setTimeout(() => {
      void renderMermaid(code, theme, look).then((r) => {
        if (cancelled) return
        if (r.ok) {
          setResult(r)
          return
        }
        confirmTimer = setTimeout(() => setResult(r), MERMAID_ERROR_CONFIRM_MS)
      })
    }, MERMAID_DEBOUNCE_MS)
    return () => {
      cancelled = true
      clearTimeout(debounceTimer)
      if (confirmTimer !== null) clearTimeout(confirmTimer)
    }
  }, [code, theme, look])

  return result
}

interface DiagramSize {
  width: number
  height: number
  chart: boolean
}

/** Mounts `svg` in `content` at its natural size (its viewBox), whatever size mermaid gave it. */
function mountNatural(content: HTMLElement, svg: string): DiagramSize | null {
  mountSvg(content, svg)
  const el = content.querySelector('svg')
  const box = el?.viewBox.baseVal
  if (!el || !box || box.width === 0) return null
  el.setAttribute('width', String(box.width))
  el.setAttribute('height', String(box.height))
  el.style.maxWidth = 'none'
  return { width: box.width, height: box.height, chart: CHART_ROLES.has(el.getAttribute('aria-roledescription') ?? '') }
}

interface ZoomState {
  selection: Selection<HTMLDivElement, unknown, null, undefined>
  behavior: ZoomBehavior<HTMLDivElement, unknown>
  identity: ZoomTransform
  size: DiagramSize
}

interface ZoomView {
  height: number | null
  zoomBy: (factor: number) => void
  fit: () => void
}

/** Mounts the rendered diagram and wires d3-zoom: the view transforms `content` inside `host`. */
function useZoomView(svg: string | null, host: RefObject<HTMLDivElement | null>, content: RefObject<HTMLDivElement | null>): ZoomView {
  const [height, setHeight] = useState<number | null>(null)
  const zoomRef = useRef<ZoomState | null>(null)

  useEffect(() => {
    const hostEl = host.current
    const contentEl = content.current
    if (svg === null || !hostEl || !contentEl) return
    let cancelled = false
    const size = mountNatural(contentEl, svg)
    if (!size) return
    const fitWidth = hostEl.clientWidth / size.width
    const scale = Math.min(1, size.chart ? fitWidth : Math.max(MIN_OPEN_SCALE, fitWidth))
    const viewHeight = Math.min(MAX_VIEW_HEIGHT, Math.ceil(size.height * scale))
    setHeight(viewHeight)

    void Promise.all([import('d3-zoom'), import('d3-selection')]).then(([{ zoom, zoomIdentity }, { select }]) => {
      if (cancelled) return
      const behavior = zoom<HTMLDivElement, unknown>()
        .scaleExtent(SCALE_EXTENT)
        // A plain wheel scrolls the page; ctrl/cmd + wheel (and a trackpad pinch) zooms.
        .filter((e: MouseEvent) => (e.type === 'wheel' ? e.ctrlKey || e.metaKey : e.button === 0))
        .on('zoom', ({ transform }: { transform: { x: number; y: number; k: number } }) => {
          contentEl.style.transform = `translate(${transform.x}px, ${transform.y}px) scale(${transform.k})`
        })
      const selection = select(hostEl)
      selection.call(behavior)
      zoomRef.current = { selection, behavior, identity: zoomIdentity, size }
      const x = Math.max(0, (hostEl.clientWidth - size.width * scale) / 2)
      behavior.transform(selection, zoomIdentity.translate(x, 0).scale(scale))
    })

    return () => {
      cancelled = true
      zoomRef.current?.selection.on('.zoom', null)
      zoomRef.current = null
    }
  }, [svg, host, content])

  const zoomBy = useCallback((factor: number) => {
    const z = zoomRef.current
    if (z) z.behavior.scaleBy(z.selection, factor)
  }, [])

  const fit = useCallback(() => {
    const z = zoomRef.current
    const hostEl = host.current
    if (!z || !hostEl) return
    const k = Math.min(hostEl.clientWidth / z.size.width, hostEl.clientHeight / z.size.height)
    const x = (hostEl.clientWidth - z.size.width * k) / 2
    const y = (hostEl.clientHeight - z.size.height * k) / 2
    z.behavior.transform(z.selection, z.identity.translate(x, y).scale(k))
  }, [host])

  return { height, zoomBy, fit }
}

const viewStyle: CSSProperties = {
  position: 'relative',
  overflow: 'hidden',
  border: '1px solid var(--color-glass-border)',
  borderRadius: 4,
  cursor: 'grab',
  touchAction: 'none',
}

const contentStyle: CSSProperties = { transformOrigin: '0 0', width: 'max-content' }

/** The rendered diagram in its pan-and-zoom view, with FlowCanvas's zoom controls. */
function DiagramView({ svg }: { svg: string }) {
  const host = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const { height, zoomBy, fit } = useZoomView(svg, host, content)
  return (
    <div style={{ margin: '0.6em 0' }}>
      <div ref={host} role="img" aria-label="Mermaid diagram" className="mermaid-diagram" style={{ ...viewStyle, height: height ?? undefined }}>
        {/* Safe: the SVG comes only from renderMermaid(), whose securityLevel 'strict' and
            htmlLabels false sanitise labels and refuse click/script directives; mountSvg mounts it. */}
        <div ref={content} style={contentStyle} />
      </div>
      <div role="toolbar" aria-label="View" style={{ display: 'flex', justifyContent: 'flex-end', gap: 4, marginTop: 4 }}>
        <Button size="xs" variant="secondary" icon={<TbZoomIn />} aria-label="Zoom in" title="Zoom in" onClick={() => zoomBy(ZOOM_STEP)} />
        <Button size="xs" variant="secondary" icon={<TbZoomOut />} aria-label="Zoom out" title="Zoom out" onClick={() => zoomBy(1 / ZOOM_STEP)} />
        <Button size="xs" variant="secondary" icon={<TbFocusCentered />} aria-label="Fit to view" title="Fit to view" onClick={fit} />
      </div>
    </div>
  )
}

/** A malformed diagram replaces only its own fence: the message, then the source. */
function DefaultError({ message, code }: { message: string; code: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '8px 10px', border: '1px solid var(--color-glass-border)', borderRadius: 4, margin: '0.6em 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--color-destructive)', fontSize: 12, fontWeight: 600 }}>
        <TbAlertTriangle />
        <span>Diagram failed to render: {message}</span>
      </div>
      <pre style={{ margin: 0, color: 'var(--color-text-secondary)' }}>{code}</pre>
    </div>
  )
}

export function MermaidDiagram({ code, renderError }: MermaidDiagramProps) {
  const result = useMermaidRender(code)
  if (result === null) {
    return (
      <div role="status" aria-label="Rendering diagram" style={{ minHeight: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-secondary)', margin: '0.6em 0' }}>
        <TbLoader2 size={14} className="mermaid-pending-spinner" />
      </div>
    )
  }
  if (!result.ok) return <>{renderError ? renderError(result.message) : <DefaultError message={result.message} code={code} />}</>
  return <DiagramView svg={result.svg} />
}
