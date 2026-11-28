// Shared plumbing for PLAZA OPS: the hash route, the URL look/theme override, the panel-state
// switch (loading / empty / error) and a media-query hook.
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { TbAlertTriangle, TbRefresh } from 'react-icons/tb'
import { Button, EmptyState, useTheme, type LookName, type ThemeName } from '../../../src/index'

export type TabId = 'floor' | 'feeds' | 'telemetry' | 'config'
export const TAB_IDS: readonly TabId[] = ['floor', 'feeds', 'telemetry', 'config']

/** What a panel shows: its data, or one of the three states every view must handle (§7). */
export type PanelState = 'ready' | 'loading' | 'empty' | 'error'
const STATES: readonly PanelState[] = ['ready', 'loading', 'empty', 'error']

export interface Route {
  tab: TabId
  state: PanelState
}

/** `#floor`, `#telemetry?state=error` … The URL owns the tab (DESIGN-CONTRACT §2). */
function parseHash(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?')
  const tab = (TAB_IDS as readonly string[]).includes(path) ? (path as TabId) : 'floor'
  const raw = new URLSearchParams(query).get('state')
  const state = (STATES as readonly string[]).includes(raw ?? '') ? (raw as PanelState) : 'ready'
  return { tab, state }
}

export function useRoute(): [Route, (tab: TabId) => void] {
  const [route, setRoute] = useState(() => parseHash(location.hash))
  useEffect(() => {
    const on = () => setRoute(parseHash(location.hash))
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  // Changing tab keeps the forced state, so a screenshot run can walk every tab in one state.
  const go = (tab: TabId) => {
    location.hash = route.state === 'ready' ? tab : `${tab}?state=${route.state}`
  }
  return [route, go]
}

const isLook = (v: string | null): v is LookName => v === 'standard' || v === 'vaporwave' || v === 'vice'
const isTheme = (v: string | null): v is ThemeName => v === 'dark' || v === 'light'
function stored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/**
 * Matches React to what index.html pre-painted: `?look=` / `?theme=` preview without being
 * saved, and with nothing saved the site opens in vaporwave and follows the system's dark/light.
 * Runs as a layout effect so the first paint is already right.
 */
export function useInitialLookAndTheme() {
  const { setLook, setTheme } = useTheme()
  useLayoutEffect(() => {
    const q = new URLSearchParams(location.search)
    const look = q.get('look')
    const theme = q.get('theme')
    if (isLook(look)) setLook(look)
    else if (!isLook(stored('look'))) setLook('vaporwave')
    if (isTheme(theme)) setTheme(theme)
    else if (!isTheme(stored('theme'))) setTheme(matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
  }, [setLook, setTheme])
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const m = matchMedia(query)
    const on = () => setMatches(m.matches)
    m.addEventListener('change', on)
    on()
    return () => m.removeEventListener('change', on)
  }, [query])
  return matches
}

interface PanelBodyProps {
  state: PanelState
  /** What this panel holds, for the state copy ("storefronts", "feeds" …). */
  noun: string
  /** One line: what to do when there is nothing yet. */
  emptyHint: string
  /** The empty state's title, when "No {noun} yet" does not read right. */
  emptyTitle?: string
  onRetry?: () => void
  children: ReactNode
}

/** The loading, empty and error bodies every panel shares (DESIGN-CONTRACT §7). */
export function PanelBody({ state, noun, emptyHint, emptyTitle, onRetry, children }: PanelBodyProps) {
  if (state === 'loading') {
    return (
      <div role="status" style={{ padding: 'var(--space-lg) var(--space-md)', fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>
        Loading {noun}…
      </div>
    )
  }
  if (state === 'empty') return <EmptyState size="sm" title={emptyTitle ?? `No ${noun} yet`} description={emptyHint} />
  if (state === 'error') {
    return (
      <EmptyState
        size="sm"
        icon={<TbAlertTriangle />}
        title={`Couldn't load ${noun}`}
        description="The Galleria's back office did not answer. The rest of the console still works."
        action={onRetry && <Button size="sm" variant="secondary" icon={<TbRefresh />} onClick={onRetry}>Retry</Button>}
      />
    )
  }
  return <>{children}</>
}

/** Panel body padding (§6: `--space-md` inside a panel). */
export const PAD = { padding: 'var(--space-md)' } as const
