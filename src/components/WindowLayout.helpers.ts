import type { DockviewApi, DockviewGroupPanel, PanelTransfer, SerializedDockview } from 'dockview-react'
import type { WindowKind } from './WindowLayout.js'

/** Where `open` puts a new window: beside another window, along one edge of the whole layout, or
 *  stacked as a tab with another window. */
export type WindowPlacement =
  | { beside: string; side: 'left' | 'right' | 'above' | 'below' }
  | { edge: 'left' | 'right' | 'above' | 'below' }
  | { stackWith: string }

/** The imperative surface an app's own buttons call. */
export interface WindowLayoutApi {
  /** Opens a window of this kind, or focuses the open one; returns false at the map limit. */
  open: (kindId: string, at?: WindowPlacement) => boolean
  close: (windowId: string) => void
  isOpen: (kindId: string) => boolean
  mapCount: () => number
  /** Moves the pane window's group to a new browser window. */
  popOut: (windowId: string) => void
}

/** A window's kind is the part of its id before `:` (map windows are `map:1`, `map:2`…). */
export function kindOf(windowId: string): string {
  const i = windowId.indexOf(':')
  return i === -1 ? windowId : windowId.slice(0, i)
}

/** Whether the group may pop out: every window in it is a pane, and the main window is not in it. */
export function groupCanPopOut(group: DockviewGroupPanel, kinds: ReadonlyMap<string, WindowKind>, mainWindowId: string): boolean {
  return group.panels.length > 0 && group.panels.every(p => p.id !== mainWindowId && kinds.get(kindOf(p.id))?.role === 'pane')
}

/** What the API reads on each call, so a later render's kinds, map limit and pop-out reach it. */
export interface ApiDeps {
  raw: DockviewApi
  current: () => {
    kinds: ReadonlyMap<string, WindowKind>
    mainWindowId: string
    hideMainHeader: boolean
    maxMaps: number
    popOutGroup: (group: DockviewGroupPanel) => void
  }
}

const DIRECTION = { left: 'left', right: 'right', above: 'above', below: 'below' } as const

/** Beside the main window, where a window goes when its asked-for place cannot take it. */
function besideMain(d: ApiDeps) {
  const main = d.current().mainWindowId
  return d.raw.getPanel(main) ? { referencePanel: main, direction: 'right' as const } : undefined
}

/**
 * The asked-for place, unless it names a window that is not open, sits in a pop-out window, or
 * stacks onto a main window with no tab strip: then beside the main window.
 */
function positionFor(d: ApiDeps, at: WindowPlacement | undefined) {
  if (!at) return besideMain(d)
  if ('edge' in at) return { direction: DIRECTION[at.edge] }
  const ref = 'stackWith' in at ? at.stackWith : at.beside
  const panel = d.raw.getPanel(ref)
  const { mainWindowId, hideMainHeader } = d.current()
  const stacksOnHiddenMain = 'stackWith' in at && ref === mainWindowId && hideMainHeader
  if (!panel || panel.group.api.location.type === 'popout' || stacksOnHiddenMain) return besideMain(d)
  return 'stackWith' in at ? { referencePanel: ref, direction: 'within' as const } : { referencePanel: ref, direction: DIRECTION[at.side] }
}

function openWindow(d: ApiDeps, kindId: string, at: WindowPlacement | undefined): boolean {
  const { kinds, maxMaps } = d.current()
  const kind = kinds.get(kindId)
  if (!kind) return false
  const same = d.raw.panels.filter(p => kindOf(p.id) === kindId)
  if (kind.role === 'pane' && same.length > 0) {
    same[0].api.setActive()
    return true
  }
  if (kind.role === 'map' && countMaps(d) >= maxMaps) return false
  const n = nextNumber(same.map(p => p.id))
  const id = kind.role === 'map' ? `${kindId}:${n}` : kindId
  const title = kind.role === 'map' ? `${kind.title} ${n}` : kind.title
  const position = positionFor(d, at)
  d.raw.addPanel({ id, title, component: 'window', position, ...startingSize(kind.initialSize, position?.direction) })
  return true
}

/** A kind's starting size, along the split it opens into: a width beside, a height above or
 *  below, nothing when it stacks as a tab. */
function startingSize(size: number | undefined, direction: string | undefined) {
  if (size === undefined) return {}
  if (direction === 'left' || direction === 'right') return { initialWidth: size }
  if (direction === 'above' || direction === 'below') return { initialHeight: size }
  return {}
}

/** The lowest free number among `kind:n` ids, so a closed Map 2 is the next one reopened. */
function nextNumber(ids: readonly string[]): number {
  const used = new Set(ids.map(id => Number(id.slice(id.indexOf(':') + 1))))
  let n = 1
  while (used.has(n)) n++
  return n
}

function mapWindows(d: ApiDeps) {
  const { kinds } = d.current()
  return d.raw.panels.filter(p => kinds.get(kindOf(p.id))?.role === 'map')
}

function countMaps(d: ApiDeps): number {
  return mapWindows(d).length
}

export function makeWindowApi(d: ApiDeps): WindowLayoutApi {
  return {
    open: (kindId, at) => openWindow(d, kindId, at),
    close: id => { if (id !== d.current().mainWindowId) d.raw.getPanel(id)?.api.close() },
    isOpen: kindId => d.raw.panels.some(p => kindOf(p.id) === kindId),
    mapCount: () => countMaps(d),
    popOut: id => {
      const group = d.raw.getPanel(id)?.group
      const { kinds, mainWindowId, popOutGroup } = d.current()
      if (group && groupCanPopOut(group, kinds, mainWindowId)) popOutGroup(group)
    },
  }
}

/** Whether the restored layout holds the main window and only windows of kinds the app has. */
function restoredIsUsable(d: ApiDeps): boolean {
  const { kinds, mainWindowId } = d.current()
  return d.raw.getPanel(mainWindowId) !== undefined && d.raw.panels.every(p => kinds.has(kindOf(p.id)))
}

/** Docks the windows the saved layout had popped out, since a browser opens a window only on a click. */
function dockSavedPopouts(d: ApiDeps, saved: SerializedDockview): void {
  const { kinds } = d.current()
  for (const [id, state] of Object.entries(saved.panels)) {
    if (d.raw.getPanel(id) || !kinds.has(kindOf(id))) continue
    d.raw.addPanel({ id, title: state.title ?? id, component: 'window', position: besideMain(d) })
  }
}

/** With a hidden main tab strip, moves any window stacked with the main window out beside it. */
function unstackMain(d: ApiDeps): void {
  const { mainWindowId, hideMainHeader } = d.current()
  const main = d.raw.getPanel(mainWindowId)
  if (!hideMainHeader || !main) return
  for (const panel of main.group.panels.filter(p => p.id !== mainWindowId)) {
    const title = panel.title ?? panel.id
    d.raw.removePanel(panel)
    d.raw.addPanel({ id: panel.id, title, component: 'window', position: besideMain(d) })
  }
  main.api.setActive()
}

/** Closes the newest map windows past the map limit, never the main window. */
function trimMaps(d: ApiDeps): void {
  const { maxMaps, mainWindowId } = d.current()
  const extra = mapWindows(d).filter(p => p.id !== mainWindowId).reverse()
  while (countMaps(d) > maxMaps && extra.length > 0) extra.shift()?.api.close()
}

/**
 * Restores a saved layout, docked and within the map limit. Returns false, with the layout left
 * empty, when the saved layout cannot be read or lacks the main window; the caller then builds
 * the default layout, so a stale saved layout costs the user only their arrangement.
 */
export function restoreLayout(d: ApiDeps, saved: SerializedDockview): boolean {
  const docked: SerializedDockview = { ...saved, popoutGroups: undefined }
  try {
    d.raw.fromJSON(docked)
  } catch {
    d.raw.clear()
    return false
  }
  if (!restoredIsUsable(d)) {
    d.raw.clear()
    return false
  }
  unstackMain(d)
  dockSavedPopouts(d, saved)
  trimMaps(d)
  return true
}

/** Whether a drag would carry a map window or the main window into a pop-out window. */
export function dropsAnchorIntoPopout(d: ApiDeps, target: DockviewGroupPanel | undefined, data: PanelTransfer | undefined): boolean {
  if (!target || target.api.location.type !== 'popout' || !data) return false
  const { kinds, mainWindowId } = d.current()
  const dragged = data.panelId !== null ? [data.panelId] : (d.raw.getGroup(data.groupId)?.panels.map(p => p.id) ?? [])
  return dragged.some(id => id === mainWindowId || kinds.get(kindOf(id))?.role === 'map')
}

const THEME_ATTRIBUTES = ['data-theme', 'data-look']

/** Keeps a pop-out window's theme and look the same as the main window's while it is open. */
export function followTheme(popout: Window): void {
  const copy = () => {
    for (const name of THEME_ATTRIBUTES) {
      const value = document.documentElement.getAttribute(name)
      if (value === null) popout.document.documentElement.removeAttribute(name)
      else popout.document.documentElement.setAttribute(name, value)
    }
  }
  const observer = new MutationObserver(copy)
  popout.addEventListener('load', () => {
    copy()
    observer.observe(document.documentElement, { attributes: true, attributeFilter: THEME_ATTRIBUTES })
    popout.addEventListener('pagehide', () => observer.disconnect())
  })
}
