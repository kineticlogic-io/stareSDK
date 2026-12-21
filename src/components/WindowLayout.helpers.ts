import type { DockviewApi, DockviewGroupPanel } from 'dockview-react'
import type { WindowKind } from './WindowLayout.js'

/** Where `open` puts a new window: beside another window, or stacked as a tab with it. */
export type WindowPlacement =
  | { beside: string; side: 'left' | 'right' | 'above' | 'below' }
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

/** Whether every window in the group is a pane, so the group may pop out. */
export function groupCanPopOut(group: DockviewGroupPanel, kinds: ReadonlyMap<string, WindowKind>): boolean {
  return group.panels.length > 0 && group.panels.every(p => kinds.get(kindOf(p.id))?.role === 'pane')
}

const DIRECTION = { left: 'left', right: 'right', above: 'above', below: 'below' } as const

function positionFor(at: WindowPlacement | undefined) {
  if (!at) return undefined
  if ('stackWith' in at) return { referencePanel: at.stackWith, direction: 'within' as const }
  return { referencePanel: at.beside, direction: DIRECTION[at.side] }
}

interface ApiDeps {
  raw: DockviewApi
  kinds: ReadonlyMap<string, WindowKind>
  maxMaps: number
  popOutGroup: (group: DockviewGroupPanel) => void
}

function openWindow(d: ApiDeps, kindId: string, at: WindowPlacement | undefined): boolean {
  const kind = d.kinds.get(kindId)
  if (!kind) return false
  const same = d.raw.panels.filter(p => kindOf(p.id) === kindId)
  if (kind.role === 'pane' && same.length > 0) {
    same[0].api.setActive()
    return true
  }
  if (kind.role === 'map' && countMaps(d) >= d.maxMaps) return false
  const n = nextNumber(same.map(p => p.id))
  const id = kind.role === 'map' ? `${kindId}:${n}` : kindId
  const title = kind.role === 'map' ? `${kind.title} ${n}` : kind.title
  d.raw.addPanel({ id, title, component: 'window', position: positionFor(at) })
  return true
}

/** The lowest free number among `kind:n` ids, so a closed Map 2 is the next one reopened. */
function nextNumber(ids: readonly string[]): number {
  const used = new Set(ids.map(id => Number(id.slice(id.indexOf(':') + 1))))
  let n = 1
  while (used.has(n)) n++
  return n
}

function countMaps(d: ApiDeps): number {
  return d.raw.panels.filter(p => d.kinds.get(kindOf(p.id))?.role === 'map').length
}

export function makeWindowApi(d: ApiDeps): WindowLayoutApi {
  return {
    open: (kindId, at) => openWindow(d, kindId, at),
    close: id => d.raw.getPanel(id)?.api.close(),
    isOpen: kindId => d.raw.panels.some(p => kindOf(p.id) === kindId),
    mapCount: () => countMaps(d),
    popOut: id => {
      const group = d.raw.getPanel(id)?.group
      if (group && groupCanPopOut(group, d.kinds)) d.popOutGroup(group)
    },
  }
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
