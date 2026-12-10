/**
 * contentListLayout.ts — the content-list page geometry `ContentListFrame` draws: the facet rail,
 * the search box's cap, the list column's width and placement, and the card grid (cards of one
 * fixed size, at most three across). A non-component module so the frame, a card grid and the
 * tests share the one definition.
 */
import type { CSSProperties } from 'react'

/** The gap between cards. */
export const GRID_GAP = 'var(--space-md)'

/**
 * A card's width, the same at every window width and never stretched: a quarter of the room beside
 * a 220px rail, less the gaps, `(100vw − 2×16 gutter − 220 rail − 16 gap − 3×16) / 4`
 * = `(100vw − 316px) / 4` (≈401px on a 1920px window, ≈281px on 1440px) — and never under 220px,
 * nor wider than the grid on a screen narrower than one card.
 */
export const TILE_WIDTH = 'min(100%, max(220px, (100vw - 316px) / 4))'

/** At most three cards across; leftover width is margin, never wider cards. */
const GRID_MAX_COLUMNS = 3

/** Fixed-width card columns, as many as fit; the grid's own width ({@link GRID_MAX_WIDTH}) caps it at three. */
export const GRID_COLUMNS = `repeat(auto-fill, ${TILE_WIDTH})`

/** Room for a classic (non-overlay) vertical scrollbar inside the scrolling grid, so the third
 *  column still fits where scrollbars take layout space. */
const SCROLLBAR_ALLOWANCE = 16

/** The widest the card grid gets: three cards, their gaps and a scrollbar. */
export const GRID_MAX_WIDTH =
  `calc(${GRID_MAX_COLUMNS} * max(220px, (100vw - 316px) / 4) + ${GRID_MAX_COLUMNS - 1} * ${GRID_GAP} + ${SCROLLBAR_ALLOWANCE}px)`


/** The facet rail's width. */
export const RAIL_WIDTH = 260

/** The space between the facet rail and the list. */
export const RAIL_GAP = 'var(--space-lg)'

/** A list of rows (LOOM's feeds, FORGE's notebooks, the Directory's table) is capped at a reading
 *  width, so rows never stretch edge to edge. */
const READING_WIDTH = 1040

/** The search box is never wider than this share of the page. */
export const SEARCH_MAX_WIDTH = '60vw'

/**
 * How wide the list column is and where it sits:
 * - `full`: everything beside the rail (LEDGER's item table).
 * - `reading`: at most {@link READING_WIDTH} (row lists).
 * - `grid`: at most {@link GRID_MAX_WIDTH}, three fixed-size cards (LEDGER's and the Directory's
 *   card grids).
 *
 * `reading` and `grid` are centered on the WHOLE page, as if the rail were not there, so the empty space falls to the right of the list rather than between the rail and
 * the list.
 */
export type ListWidth = 'full' | 'reading' | 'grid'

/**
 * A capped list column centered on the page. The column is a flex item of the rail row, whose
 * width is the page less its symmetric gutters, so a percentage here is a share of the page:
 *   width       = min(the room beside the rail, max)
 *   margin-left = max(0, (row − max) / 2 − rail − gap)
 * A column whose page-centered position would reach under the rail starts just past it (the margin
 * bottoms out at zero) and keeps whatever room is left on the right; a window too narrow even for
 * that shrinks the column to the room beside the rail, which is never negative. No measurement and
 * never a sideways scroll.
 */
export function pageCenteredColumn(max: string): CSSProperties {
  return {
    flex: 'none',
    width: `max(0px, min(100% - ${RAIL_WIDTH}px - ${RAIL_GAP}, ${max}))`,
    marginLeft: `max(0px, (100% - ${max}) / 2 - ${RAIL_WIDTH}px - ${RAIL_GAP})`,
  }
}

export const COLUMN_MAX: Record<Exclude<ListWidth, 'full'>, string> = {
  reading: `${READING_WIDTH}px`,
  grid: GRID_MAX_WIDTH,
}
