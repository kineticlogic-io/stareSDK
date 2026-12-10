/**
 * ContentListFrame — the layout every searchable content list shares: a search box at the top
 * with the list's own controls, a facet rail on the left, the list with its loading, error, empty
 * and no-match states, and pagination with a page size. The app supplies its own search state,
 * facets, rows, page sizes and result window.
 */
import type { CSSProperties, ReactNode } from 'react'
import { TbSearch } from 'react-icons/tb'
import { Button } from './Button.js'
import { EmptyState } from './EmptyState.js'
import { Pagination } from './Pagination.js'
import { SearchInput } from './SearchInput.js'
import { COLUMN_MAX, RAIL_GAP, RAIL_WIDTH, SEARCH_MAX_WIDTH, pageCenteredColumn, type ListWidth } from './contentListLayout.js'

/** The page gutters: the same on the left and the right, easing in on a
 *  narrow window so the layout never scrolls sideways. */
const PAGE_PADDING = 'var(--space-lg) clamp(var(--space-md), 3vw, var(--space-xl))'

const centered: CSSProperties = {
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 13,
  color: 'var(--color-text-secondary)',
  fontFamily: 'var(--font-sans)',
}

export interface ContentListFrameProps {
  /** What the list holds, lowercase plural ("items", "people"): its loading, error and no-match copy. */
  noun: string
  /** The search box: its accessible name, placeholder, text, and the search it starts once typing pauses. */
  searchLabel: string
  searchPlaceholder: string
  query: string
  onQueryChange: (q: string) => void
  onSearch: (q: string) => void
  /** Controls after the search box. */
  toolbar?: ReactNode
  /** Actions at the end of the toolbar, after Clear all filters. */
  actions?: ReactNode
  /** Whether anything narrows the search, and how to clear it. */
  active: boolean
  onClearFilters: () => void
  /** The facet rail. */
  rail: ReactNode
  /** Above the list: a notice or a bulk-action bar. */
  aboveList?: ReactNode
  /** The first page is still being read. */
  loading: boolean
  /** The search failed (and how to try again). */
  error: boolean
  onRetry: () => void
  /** The page holds nothing. */
  empty: boolean
  /** The empty state's title when no filter is set. */
  emptyTitle: string
  /** The page's rows (rendered only when there are some). */
  children: ReactNode
  /** Paging (shown with rows): the page's offset and size, the total and the page's row count. */
  offset: number
  limit: number
  total: number | null
  itemCount: number
  /** A newer page is being read. */
  paging: boolean
  onOffsetChange: (offset: number) => void
  onLimitChange: (limit: number) => void
  /** The page sizes offered. */
  pageSizes: number[]
  /** The search's result window: `offset + limit` never passes it. */
  resultWindow: number
  /** How wide the list is and where it sits ({@link ListWidth}). Default `full`. */
  listWidth?: ListWidth
}

export function ContentListFrame(props: ContentListFrameProps) {
  const { noun, active, onClearFilters } = props
  let body: ReactNode
  if (props.loading) {
    body = <div style={centered}>Loading {noun}…</div>
  } else if (props.error) {
    body = (
      <EmptyState
        title={`Couldn't load ${noun}.`}
        action={<Button variant="secondary" size="sm" onClick={props.onRetry}>Retry</Button>}
        style={{ flex: 1 }}
      />
    )
  } else if (props.empty) {
    body = active ? (
      <EmptyState
        icon={<TbSearch />}
        title={`No ${noun} match your search and filters.`}
        action={<Button variant="ghost" size="sm" onClick={onClearFilters}>Clear filters</Button>}
        style={{ flex: 1 }}
      />
    ) : (
      <EmptyState title={props.emptyTitle} style={{ flex: 1 }} />
    )
  } else {
    body = props.children
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: PAGE_PADDING, gap: 'var(--space-md)', minHeight: 0, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', flexShrink: 0, flexWrap: 'wrap' }}>
        <SearchInput
          aria-label={props.searchLabel}
          placeholder={props.searchPlaceholder}
          value={props.query}
          onChange={props.onQueryChange}
          onDebouncedChange={props.onSearch}
          style={{ flex: '1 1 260px', maxWidth: SEARCH_MAX_WIDTH }}
        />
        {props.toolbar}
        {active && <Button variant="ghost" size="sm" onClick={onClearFilters}>Clear all filters</Button>}
        {props.actions}
      </div>

      <div data-testid="content-list-row" style={{ display: 'flex', flex: 1, minHeight: 0, gap: RAIL_GAP }}>
        <div
          style={{
            width: RAIL_WIDTH, flexShrink: 0, borderRight: '1px solid var(--color-glass-border)',
            paddingRight: 'var(--space-md)', overflowY: 'auto',
          }}
        >
          {props.rail}
        </div>

        <div
          data-testid="content-list-column"
          style={{
            flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)',
            ...(props.listWidth && props.listWidth !== 'full' ? pageCenteredColumn(COLUMN_MAX[props.listWidth]) : null),
          }}
        >
          {props.aboveList}
          {body}
          {props.itemCount > 0 && (
            <div style={{ flexShrink: 0, display: 'flex', justifyContent: 'flex-end', padding: '8px 0' }}>
              <Pagination
                offset={props.offset}
                limit={props.limit}
                total={props.total}
                itemCount={props.itemCount}
                onOffsetChange={props.onOffsetChange}
                maxOffset={props.resultWindow - props.limit}
                loading={props.paging}
                pageSizes={props.pageSizes}
                onLimitChange={props.onLimitChange}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
