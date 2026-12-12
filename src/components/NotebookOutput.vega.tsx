import { useEffect, useRef, useState } from 'react'
import { themeFor } from '../styles/chromeTheme.js'
import { useTheme } from '../theme/useTheme.js'

/**
 * A Vega-Lite chart. `vega-embed` and `vega-interpreter` load on first use. Expressions run in
 * Vega's interpreter (`ast: true`), never `new Function`, so the chart works under a content-
 * security policy without `unsafe-eval`. Axis, legend and title text take the theme's secondary
 * text colour; series take the stareSDK chart tones in their usual order.
 */
export function VegaLiteChart({ spec }: { spec: Record<string, unknown> }) {
  const host = useRef<HTMLDivElement>(null)
  const { theme, look } = useTheme()
  const palette = themeFor(theme, look)
  const [failed, setFailed] = useState<string | null>(null)

  useEffect(() => {
    const el = host.current
    if (!el) return
    let finalize: (() => void) | undefined
    let live = true
    const text = palette.colorTextSecondary
    const config = {
      background: 'transparent',
      font: 'inherit',
      view: { stroke: null },
      axis: { labelColor: text, titleColor: text, gridColor: palette.colorGlassBorder, domainColor: text, tickColor: text },
      legend: { labelColor: text, titleColor: text },
      title: { color: palette.colorTextPrimary },
      range: {
        category: [palette.colorAccent, palette.statusInfo, palette.statusWarning, palette.colorDestructive, palette.colorTextSecondary, palette.statusSuccess],
      },
    }
    void Promise.all([import('vega-embed'), import('vega-interpreter')])
      .then(async ([{ default: embed }, { expressionInterpreter }]) => {
        if (!live) return
        const result = await embed(el, spec as never, { actions: false, renderer: 'svg', ast: true, expr: expressionInterpreter, config: config as never })
        if (live) finalize = () => result.finalize()
        else result.finalize()
        setFailed(null)
      })
      .catch((e: unknown) => {
        if (live) setFailed(e instanceof Error ? e.message : String(e))
      })
    return () => {
      live = false
      finalize?.()
      el.replaceChildren()
    }
  }, [spec, palette])

  return (
    <div style={{ padding: 12 }}>
      {failed && <div role="alert" style={{ fontSize: 12, color: 'var(--color-destructive)' }}>The chart could not be drawn: {failed}</div>}
      <div ref={host} data-testid="vega-chart" style={{ width: '100%', minHeight: failed ? 0 : 40 }} />
    </div>
  )
}
