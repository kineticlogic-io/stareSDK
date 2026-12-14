/**
 * The content-list geometry: the CSS math `pageCenteredColumn`
 * emits, evaluated at real window widths, centers a capped list on the WHOLE page, never reaches
 * under the facet rail and never scrolls sideways.
 */
import { describe, expect, it } from 'vitest'
import { COLUMN_MAX, RAIL_WIDTH, SEARCH_MAX_WIDTH, TILE_WIDTH, pageCenteredColumn } from './contentListLayout.js'

const SPACE: Record<string, number> = { '--space-md': 16, '--space-lg': 24, '--space-xl': 32 }

/** Evaluate one of the layout's CSS lengths (calc/min/max over px, %, vw and spacing tokens) to px
 *  on a window `vw` wide. */
function px(expr: string, percentOf: number, vw: number): number {
  const js = expr
    .replace(/var\((--[a-z-]+)\)/g, (_, name: string) => String(SPACE[name]))
    .replace(/calc\(/g, '(')
    .replace(/min\(/g, 'Math.min(')
    .replace(/max\(/g, 'Math.max(')
    .replace(/(\d+(?:\.\d+)?)vw/g, (_, n: string) => String((Number(n) / 100) * vw))
    .replace(/(\d+(?:\.\d+)?)%/g, (_, n: string) => String((Number(n) / 100) * percentOf))
    .replace(/(\d+(?:\.\d+)?)px/g, '$1')
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- evaluates the layout's own CSS lengths, never outside input
  return Function(`"use strict"; return (${js})`)() as number
}

/** The page gutter at a window width: clamp(16px, 3vw, 32px). */
const gutter = (w: number) => Math.min(32, Math.max(16, 0.03 * w))

/** Where a capped column lands on a page `w` wide: its left and right edges, in page px. */
function place(kind: keyof typeof COLUMN_MAX, w: number) {
  const row = w - 2 * gutter(w)
  const style = pageCenteredColumn(COLUMN_MAX[kind])
  const width = px(String(style.width), row, w)
  const margin = px(String(style.marginLeft), row, w)
  const left = gutter(w) + RAIL_WIDTH + 24 + margin
  return { left, right: left + width, width, railEnd: gutter(w) + RAIL_WIDTH }
}

describe('content list layout', () => {
  it('sizes a card exactly as the old four-column grid did, never under 220px', () => {
    // (window − 2×16 gutter − 220 rail − 16 gap − 3×16 card gaps) / 4.
    for (const w of [2560, 1920, 1680, 1440]) expect(px(TILE_WIDTH, 10_000, w)).toBeCloseTo((w - 316) / 4, 6)
    expect(px(TILE_WIDTH, 10_000, 1100)).toBe(220)
    expect(px(TILE_WIDTH, 200, 375), 'never wider than the grid').toBe(200)
  })

  it('caps the grid at three cards, their gaps and a scrollbar', () => {
    expect(px(COLUMN_MAX.grid, 0, 1920)).toBeCloseTo(3 * 401 + 2 * 16 + 16, 6)
    expect(px(COLUMN_MAX.grid, 0, 1440)).toBeCloseTo(3 * 281 + 2 * 16 + 16, 6)
  })

  it('caps the search box at 60% of the page', () => {
    expect(SEARCH_MAX_WIDTH).toBe('60vw')
  })

  it('centers the card grid on the whole page when the window has room (1920px)', () => {
    const { left, right, width } = place('grid', 1920)
    expect(width).toBeCloseTo(1251, 6)
    expect(left + right).toBeCloseTo(1920, 6)
  })

  it('centers the reading column on the whole page (1920px and 2560px)', () => {
    for (const w of [1920, 2560]) {
      const { left, right } = place('reading', w)
      expect(left + right).toBeCloseTo(w, 6)
    }
  })

  it('starts just past the rail, never under it, when centering would overlap (1440px)', () => {
    for (const kind of ['grid', 'reading'] as const) {
      const { left, right, railEnd } = place(kind, 1440)
      expect(left).toBe(railEnd + 24)
      expect(right).toBeLessThanOrEqual(1440 - gutter(1440))
      // More empty space on the right than between the rail and the list (or none on either).
      expect(1440 - gutter(1440) - right).toBeGreaterThanOrEqual(0)
    }
  })

  it('never scrolls sideways, down to a phone', () => {
    for (const w of [1280, 1024, 768, 375, 320]) {
      for (const kind of ['grid', 'reading'] as const) {
        const { left, right, width } = place(kind, w)
        expect(width).toBeGreaterThanOrEqual(0)
        expect(right).toBeLessThanOrEqual(Math.max(left, w - gutter(w)))
      }
    }
  })
})
