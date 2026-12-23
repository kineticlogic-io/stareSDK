/**
 * WindowLayout — an app's windows tiled and stacked around one main window, with pane windows that
 * pop out to a second browser window.
 *
 * - Built on dockview (an optional peer, so this lives behind `@kineticlogic/staresdk/windows`).
 *   The consumer imports `dockview-react/dist/styles/dockview.css` once; `styles.css` maps its
 *   variables onto the design tokens under `.ui-windows`.
 * - Drag a tab onto a window's edge to tile it beside, or onto a tab strip to stack it.
 * - The main window never closes or pops out. With `hideMainHeader` it has no tab strip and windows
 *   only tile around it, never stack onto it.
 * - A pop-out is a same-origin window the browser opens on the click, rendering the same React tree
 *   through a portal: the pane keeps its state and the page's memory, and no second app loads. The
 *   page's stylesheets are copied in with the nonce from the pop-out page's own
 *   `<meta property="csp-nonce">` (its policy is its own), and the window follows theme and look.
 *   Map windows never pop out. A popped-out window carries the `marking` banner. Overlays opened inside a popped-out window (popovers, menus,
 *   dialogs, tooltips) render into and listen on that window's document.
 * - Persistence belongs to the app: `onLayoutChange` reports the layout and `saved` restores it.
 *   A pop-out restores docked, because a browser opens a new window only on a click. A saved layout
 *   that cannot be read, or lacks the main window, gives way to `defaultLayout`; one with more maps
 *   than `maxMaps` loses its newest.
 * - `open` never stacks onto a main window with no tab strip and never places into a pop-out: a
 *   place it cannot use becomes beside the main window.
 */
import { createPortal } from 'react-dom'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  DockviewReact, type DockviewApi, type DockviewGroupPanel, type DockviewReadyEvent, type DockviewTheme,
  type IDockviewHeaderActionsProps, type IDockviewPanelHeaderProps, type IDockviewPanelProps, type SerializedDockview,
} from 'dockview-react'
import { TbArrowBackUp, TbExternalLink, TbX } from 'react-icons/tb'
import { getCspNonce, metaNonce } from '../csp/cspNonce.js'
import { Button } from './Button.js'
import { ClassificationBanner, type ClassificationBannerProps } from './ClassificationBanner.js'
import { HostDocumentContext } from '../internal/hostDocument.js'
import { dropsAnchorIntoPopout, followTheme, groupCanPopOut, keepSizesOnChange, kindOf, makeWindowApi, restoreLayout, type ApiDeps, type WindowLayoutApi, type WindowSize } from './WindowLayout.helpers.js'

export type { WindowInstance, WindowLayoutApi, WindowPlacement, WindowSize } from './WindowLayout.helpers.js'

/** One kind of window the app can open. */
export interface WindowKind {
  /** Also the window id; a map window's id is `<id>:<n>`, an instance's `<id>:<key>`. */
  id: string
  title: string
  /** A react-icons/tb glyph. */
  icon: ReactNode
  /** `map` windows count against `maxMaps` and never pop out. */
  role: 'map' | 'pane'
  /** A pane kind with one window per thing it shows (a table per layer): `open` takes a
   *  `WindowInstance`, and the window's id is `<id>:<key>`. Without it a pane has one window. */
  instances?: boolean
  /** The tab title of one of its windows, read on each render, so a renamed subject renames the
   *  tab. Without it the title is the one the window opened with. */
  titleOf?: (windowId: string) => string
  /** The window's size along the split it opens into: px, or a percentage of the whole layout's
   *  width (`'20%'`) for a window that opens beside, to the left or right. A percentage leaves a
   *  split above or below even. Without it the split is even. */
  initialSize?: WindowSize
  /** Asked when the window's tab close is clicked; `false` keeps the window where it is (an unsaved
   *  edit's prompt, a pane the app holds open). Without it the tab always closes. */
  onCloseRequest?: (windowId: string) => boolean
  render: (ctx: WindowContentContext) => ReactNode
}

/** What a window's content receives. */
export interface WindowContentContext {
  windowId: string
  /** False while the window is a hidden tab: a map drops its layers, without remounting. */
  visible: boolean
  poppedOut: boolean
}

/** A layout as `onLayoutChange` reports it; give it back as `saved`. */
export type SavedWindowLayout = SerializedDockview

export interface WindowLayoutLabels {
  popOut: string
  returnToMain: string
  close: string
}

export interface WindowLayoutProps {
  kinds: readonly WindowKind[]
  /** The window that is always present: it never closes or pops out. Read when the layout is built. */
  mainWindowId: string
  /** No tab strip on the main window; other windows tile around it and never stack onto it. Read
   *  when the layout is built. */
  hideMainHeader?: boolean
  /** The layout to restore, or null to build `defaultLayout`. */
  saved: SavedWindowLayout | null
  defaultLayout: (api: WindowLayoutApi) => void
  onLayoutChange: (layout: SavedWindowLayout) => void
  maxMaps: number
  /** A same-origin blank page the app serves for pop-out windows. Under a strict policy it carries
   *  its own nonce in `<meta property="csp-nonce">`, and that nonce styles the copied sheets. */
  popoutUrl: string
  labels: WindowLayoutLabels
  /** The classification marking a popped-out window carries at its top and bottom, since the
   *  page's own banner stays on the main window. */
  marking?: ClassificationBannerProps
  /** The browser refused to open the pop-out window. */
  onPopoutBlocked: () => void
  onReady?: (api: WindowLayoutApi) => void
}

/** What the windows' parts read: only these, so a re-render of the app above leaves them alone. */
interface LayoutContext {
  mainWindowId: string
  labels: WindowLayoutLabels
  kinds: ReadonlyMap<string, WindowKind>
  popOutGroup: (api: DockviewApi, group: DockviewGroupPanel) => void
}

const Ctx = createContext<LayoutContext | null>(null)

function useLayoutContext(): LayoutContext {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('WindowLayout parts render only inside WindowLayout')
  return ctx
}

const THEME: DockviewTheme = {
  name: 'stare',
  className: 'ui-windows',
  gap: 4,
  dndOverlayBorder: '1px solid var(--border-strong)',
  dndTabIndicator: 'line',
}

/** Whether the window is on screen and whether it is popped out, kept current as they change. */
function popoutDocumentOf(location: IDockviewPanelProps['api']['location']): Document | null {
  return location.type === 'popout' ? location.getWindow().document : null
}

function useWindowState(api: IDockviewPanelProps['api']) {
  const [visible, setVisible] = useState(api.isVisible)
  // The pop-out's document while popped out, so overlays opened inside follow the window it is in.
  const [popoutDocument, setPopoutDocument] = useState(() => popoutDocumentOf(api.location))
  useEffect(() => {
    const shown = api.onDidVisibilityChange(e => setVisible(e.isVisible))
    const moved = api.onDidLocationChange(e => setPopoutDocument(popoutDocumentOf(e.location)))
    return () => { shown.dispose(); moved.dispose() }
  }, [api])
  return { visible, poppedOut: popoutDocument !== null, popoutDocument }
}

function WindowContent({ api }: IDockviewPanelProps) {
  const { kinds } = useLayoutContext()
  const state = useWindowState(api)
  const { popoutDocument, ...ctx } = state
  return (
    <HostDocumentContext.Provider value={popoutDocument}>
      <div className="ui-windows__content">{kinds.get(kindOf(api.id))?.render({ windowId: api.id, ...ctx })}</div>
    </HostDocumentContext.Provider>
  )
}

function WindowTab({ api }: IDockviewPanelHeaderProps) {
  const { kinds, mainWindowId, labels } = useLayoutContext()
  const title = kinds.get(kindOf(api.id))?.titleOf?.(api.id) ?? api.title
  const closable = api.id !== mainWindowId
  const close = () => { if (kinds.get(kindOf(api.id))?.onCloseRequest?.(api.id) !== false) api.close() }
  return (
    <div className="ui-windows__tab">
      <span className="ui-windows__tab-icon">{kinds.get(kindOf(api.id))?.icon}</span>
      <span className="ui-windows__tab-title">{title}</span>
      {closable && (
        <span onPointerDown={e => e.stopPropagation()}>
          <Button size="xs" variant="ghost" icon={<TbX />} aria-label={labels.close} title={labels.close} onClick={close} />
        </span>
      )}
    </div>
  )
}

function WindowActions({ group, containerApi, location }: IDockviewHeaderActionsProps) {
  const { kinds, mainWindowId, labels, popOutGroup } = useLayoutContext()
  if (!groupCanPopOut(group, kinds, mainWindowId)) return null
  const poppedOut = location?.type === 'popout'
  const label = poppedOut ? labels.returnToMain : labels.popOut
  const onClick = () => { if (poppedOut) group.api.moveTo({ position: 'right' }); else popOutGroup(containerApi, group) }
  return (
    <div className="ui-windows__actions">
      <Button size="xs" variant="ghost" icon={poppedOut ? <TbArrowBackUp /> : <TbExternalLink />} aria-label={label} title={label} onClick={onClick} />
    </div>
  )
}

const COMPONENTS = { window: WindowContent }

/** The nonce for the styles copied into a pop-out: the pop-out page's own, since its policy is its own. */
function popoutNonce(doc: Document): string | undefined {
  return metaNonce(doc) ?? getCspNonce()
}

/** Pops a group out; a refused window is reported once through `onPopoutBlocked`. */
function usePopOut(props: WindowLayoutProps) {
  const { popoutUrl, onPopoutBlocked } = props
  return useCallback((api: DockviewApi, group: DockviewGroupPanel) => {
    api.addPopoutGroup(group, { popoutUrl, onDidOpen: ({ window: w }) => followTheme(w) })
      .then(opened => { if (!opened) onPopoutBlocked() })
      .catch(() => onPopoutBlocked())
  }, [popoutUrl, onPopoutBlocked])
}

/**
 * Drop rules: a map or the main window never moves into a pop-out window, and with a hidden main
 * tab strip a drop onto
 * the main window may only tile beside it.
 */
function guardDrops(d: ApiDeps) {
  d.raw.onWillShowOverlay(e => {
    if (dropsAnchorIntoPopout(d, e.group, e.getData())) {
      e.preventDefault()
      return
    }
    const { mainWindowId, hideMainHeader } = d.current()
    const main = d.raw.getPanel(mainWindowId)
    if (hideMainHeader && main && e.group?.id === main.group.id && (e.kind !== 'content' || e.position === 'center')) e.preventDefault()
  })
}

/** Hides the main window's tab strip when asked; it is set again after a restore rebuilds groups. */
function hideMainTabs(d: ApiDeps) {
  const { mainWindowId, hideMainHeader } = d.current()
  const main = d.raw.getPanel(mainWindowId)
  if (hideMainHeader && main) main.group.header.hidden = true
}

/** Builds or restores the layout once; every later call reads the latest props. */
type SetPopouts = (popouts: readonly Window[]) => void

function useOnReady(props: WindowLayoutProps, kinds: ReadonlyMap<string, WindowKind>, popOutGroup: LayoutContext['popOutGroup'], setPopouts: SetPopouts) {
  const latest = useRef({ props, kinds, popOutGroup })
  useEffect(() => { latest.current = { props, kinds, popOutGroup } }, [props, kinds, popOutGroup])
  return useCallback((e: DockviewReadyEvent) => {
    // The main window and its tab strip are fixed when the layout is built.
    const { mainWindowId, hideMainHeader = false } = latest.current.props
    const d: ApiDeps = {
      raw: e.api,
      current: () => {
        const { props: p, kinds: k, popOutGroup: pop } = latest.current
        return { kinds: k, mainWindowId, hideMainHeader, maxMaps: p.maxMaps, popOutGroup: g => pop(e.api, g) }
      },
    }
    const api = makeWindowApi(d)
    const { saved, defaultLayout } = latest.current.props
    if (!saved || !restoreLayout(d, saved)) defaultLayout(api)
    hideMainTabs(d)
    guardDrops(d)
    keepSizesOnChange(d)
    e.api.onDidLayoutChange(() => latest.current.props.onLayoutChange(e.api.toJSON()))
    const listPopouts = () => setPopouts(e.api.getPopouts().map(p => p.window))
    e.api.onDidAddPopoutGroup(listPopouts)
    e.api.onDidRemovePopoutGroup(listPopouts)
    latest.current.props.onReady?.(api)
  }, [setPopouts])
}

/** A popped-out window's classification marking: the banner's two bars at the top and bottom of
 *  that window, with the window's layout inset between them (`.ui-windows-popout--marked`). */
function PopoutMarking({ win, marking }: { win: Window; marking: ClassificationBannerProps }) {
  useEffect(() => {
    const root = win.document.documentElement
    root.classList.add('ui-windows-popout--marked')
    return () => root.classList.remove('ui-windows-popout--marked')
  }, [win])
  return createPortal(<ClassificationBanner {...marking} />, win.document.body)
}

export function WindowLayout(props: WindowLayoutProps) {
  const kinds = useMemo(() => new Map(props.kinds.map(k => [k.id, k])), [props.kinds])
  const popOutGroup = usePopOut(props)
  const [popouts, setPopouts] = useState<readonly Window[]>([])
  const onReady = useOnReady(props, kinds, popOutGroup, setPopouts)
  const { mainWindowId, labels, marking } = props
  const ctx = useMemo(() => ({ mainWindowId, labels, kinds, popOutGroup }), [mainWindowId, labels, kinds, popOutGroup])
  return (
    <Ctx.Provider value={ctx}>
      <DockviewReact
        theme={THEME}
        components={COMPONENTS}
        defaultTabComponent={WindowTab}
        rightHeaderActionsComponent={WindowActions}
        disableFloatingGroups
        popoutUrl={props.popoutUrl}
        nonce={popoutNonce}
        onReady={onReady}
      />
      {marking?.enabled && popouts.map((win, i) => <PopoutMarking key={i} win={win} marking={marking} />)}
    </Ctx.Provider>
  )
}
