// FLOOR: the Galleria's floor plan, a level at a time, with the patrol round and its checkpoints,
// beside the selected storefront (the contract's one workspace row); the storefront table below
// it, and the storefront's detail in a right SideNav.
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { TbDotsVertical, TbDownload, TbFocusCentered, TbLock, TbPlus, TbShieldLock, TbX } from 'react-icons/tb'
import {
  Badge, Button, CollapsiblePanel, DataTable, Disclosure, Input, Label, Modal, Popover, PopoverMenuButton,
  SearchInput, SegmentedControl, Select, SideNav, themeFor, useTheme, useToast,
} from '../../../src/index'
import { MapView, type MapFitTo, type MapLine, type MapPoint } from '../../../src/map-view'
import { CHECKPOINTS, FLOOR_BOUNDS, FLOOR_PLANS, LEVELS, PATROLS, STATUS_COLOR, STORES, type Level, type Store, type StoreStatus } from './data'
import { PAD, PanelBody, type PanelState } from './shared'

export function FloorView({ state, onRetry }: { state: PanelState; onRetry: () => void }) {
  const { theme, look } = useTheme()
  const palette = themeFor(theme, look)
  const { toast, confirm } = useToast()
  const [selected, setSelected] = useState<string | null>('K-03')
  const [level, setLevel] = useState<Level>('L1')
  const [drawer, setDrawer] = useState(false)
  const [query, setQuery] = useState('')
  const [fit, setFit] = useState(0)
  const [creating, setCreating] = useState(false)
  const [menu, setMenu] = useState(false)
  const menuAnchor = useRef<HTMLSpanElement>(null)

  const store = STORES.find((s) => s.id === selected) ?? null
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? STORES.filter((s) => `${s.id} ${s.name} ${s.category}`.toLowerCase().includes(q)) : STORES
  }, [query])

  // Map colours come from the active look's palette: MapLibre cannot read CSS variables.
  const tone: Record<StoreStatus, string> = {
    Secured: palette.statusSuccess,
    'Open late': palette.statusInfo,
    Unsecured: palette.statusWarning,
    Alarm: palette.colorDestructive,
  }
  const points: MapPoint[] = [
    ...STORES.filter((s) => s.floor === level).map((s) => ({ id: s.id, latitude: s.latitude, longitude: s.longitude, color: tone[s.status], label: `${s.id} · ${s.name}` })),
    ...CHECKPOINTS.filter((c) => c.floor === level).map((c) => ({ id: c.id, latitude: c.latitude, longitude: c.longitude, color: palette.colorTextPrimary, label: `${c.id} · ${c.name} · last swipe ${c.lastSwipe}` })),
  ]
  // A mall is a few hundred metres across: fit the floor plan itself, closer than fitKey's zoom.
  const fitTo: MapFitTo = { key: fit, coordinates: FLOOR_BOUNDS, maxZoom: 18, padding: 16 }
  const lines: MapLine[] = [{ id: 'patrol', coordinates: PATROLS[level], color: palette.colorAccent, dashed: true, width: 1.5 }]

  const select = (id: string) => {
    setSelected(id)
    const s = STORES.find((x) => x.id === id)
    if (s) setLevel(s.floor)
  }
  const open = (id: string) => {
    select(id)
    setDrawer(true)
  }
  const onMapSelect = (id: string | null) => {
    const cp = CHECKPOINTS.find((c) => c.id === id)
    if (cp) toast({ variant: 'info', message: `${cp.id} · ${cp.name}: last swiped ${cp.lastSwipe} by ${cp.officer}.` })
    else if (id) select(id)
  }

  const lockShutters = async () => {
    setMenu(false)
    if (await confirm('Lock the shutters on every storefront? Staff still inside will need security to let them out.', { title: 'Lock shutters', confirmLabel: 'Lock shutters' })) {
      toast({ variant: 'warning', message: 'All shutters locked. Security has the override.' })
    }
  }

  return (
    <>
      <div className="plaza-row">
        <CollapsiblePanel
          title="Floor plan"
          persistKey="plaza:floor-plan"
          actions={
            <>
              <SegmentedControl<Level> aria-label="Level" size="sm" value={level} onChange={setLevel} options={LEVELS.map((l) => ({ value: l, label: l }))} />
              <Button size="sm" variant="secondary" icon={<TbFocusCentered />} onClick={() => setFit((f) => f + 1)}>Fit</Button>
            </>
          }
        >
          <PanelBody state={state} noun="the floor plan" emptyTitle="No floor plan yet" emptyHint="Import a floor plan to place storefronts." onRetry={onRetry}>
            <div style={PAD}>
              <MapView
                aria-label={`Floor plan of level ${level.slice(1)}, with its storefronts, patrol round and checkpoints`}
                height={300}
                outlines={FLOOR_PLANS[level]}
                points={points}
                lines={lines}
                selectedId={selected}
                onSelect={onMapSelect}
                fitTo={fitTo}
              />
            </div>
          </PanelBody>
        </CollapsiblePanel>
        <CollapsiblePanel title="Selected storefront" persistKey="plaza:selected" badge={store?.id}>
          <PanelBody state={state} noun="storefronts" emptyHint="Lease a storefront to see it here." onRetry={onRetry}>
            {store ? <StoreFacts store={store} onOpen={() => setDrawer(true)} /> : (
              <div style={{ ...PAD, fontSize: 12, color: 'var(--color-text-secondary)' }}>Select a storefront on the plan or in the table.</div>
            )}
          </PanelBody>
        </CollapsiblePanel>
      </div>

      <CollapsiblePanel
        title="Storefronts"
        persistKey="plaza:storefronts"
        badge={state === 'ready' ? String(rows.length) : undefined}
        titleActions={state === 'ready' && <SearchInput size="sm" value={query} onChange={setQuery} placeholder="Search storefronts" aria-label="Search storefronts" style={{ width: 200 }} />}
        actions={
          <>
            <Button size="sm" icon={<TbPlus />} onClick={() => setCreating(true)}>New storefront</Button>
            <span ref={menuAnchor} style={{ display: 'inline-flex' }}>
              <Button size="xs" variant="ghost" icon={<TbDotsVertical />} aria-label="Storefront actions" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)} />
            </span>
          </>
        }
      >
        <PanelBody state={state} noun="storefronts" emptyHint="Lease a storefront to start the security desk." onRetry={onRetry}>
          <DataTable<Store>
            aria-label="Storefronts"
            rows={rows}
            rowKey={(s) => s.id}
            selectedKey={selected}
            onRowClick={(s) => open(s.id)}
            empty={`No storefront matches "${query}".`}
            columns={[
              { key: 'id', header: 'Kiosk', mono: true, width: 80, sortValue: (s) => s.id },
              { key: 'name', header: 'Storefront', sortValue: (s) => s.name },
              { key: 'category', header: 'Category', width: 150, sortValue: (s) => s.category },
              { key: 'floor', header: 'Floor', width: 80, sortValue: (s) => s.floor },
              { key: 'status', header: 'Status', width: 120, render: (s) => <Badge size="sm" color={STATUS_COLOR[s.status]}>{s.status}</Badge>, sortValue: (s) => s.status },
              { key: 'footfall', header: 'Footfall', align: 'right', mono: true, width: 100, sortValue: (s) => s.footfall },
            ]}
          />
        </PanelBody>
      </CollapsiblePanel>

      <Popover open={menu} onClose={() => setMenu(false)} anchorRef={menuAnchor} ariaLabel="Storefront actions" role="menu" align="end" minWidth={200} style={{ padding: 4 }}>
        <PopoverMenuButton role="menuitem" icon={<TbDownload />} onClick={() => { setMenu(false); toast({ variant: 'success', message: 'storefronts.csv exported.' }) }}>Export CSV</PopoverMenuButton>
        <PopoverMenuButton role="menuitem" icon={<TbShieldLock />} onClick={() => { setMenu(false); toast({ variant: 'info', message: 'Patrol rerouted past the fountain court.' }) }}>Reroute patrol</PopoverMenuButton>
        <PopoverMenuButton role="menuitem" icon={<TbLock />} style={{ color: 'var(--color-destructive)' }} onClick={lockShutters}>Lock all shutters</PopoverMenuButton>
      </Popover>

      <SideNav open={drawer && store !== null} side="right" ariaLabel="Storefront detail" storageKey="plaza:drawer">
        {store && <StoreDrawer key={store.id} store={store} onClose={() => setDrawer(false)} />}
      </SideNav>

      {creating && <NewStoreModal onClose={() => setCreating(false)} />}
    </>
  )
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 120 }}>
      <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>{name}</span>
      <span style={{ fontSize: 12, color: 'var(--color-text-primary)' }}>{children}</span>
    </div>
  )
}

function StoreFacts({ store, onOpen }: { store: Store; onOpen: () => void }) {
  return (
    <div style={{ ...PAD, display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
        <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-text-primary)' }}>{store.name}</span>
        <Badge size="sm" color={STATUS_COLOR[store.status]}>{store.status}</Badge>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-md) var(--space-lg)' }}>
        <Fact name="Kiosk"><span style={{ fontFamily: 'var(--font-mono)' }}>{store.id}</span></Fact>
        <Fact name="Category">{store.category}</Fact>
        <Fact name="Floor">{store.floor}</Fact>
        <Fact name="Footfall today"><span style={{ fontFamily: 'var(--font-mono)' }}>{store.footfall.toLocaleString('en-US')}</span></Fact>
        <Fact name="Manager">{store.manager}</Fact>
        <Fact name="Leased since"><span style={{ fontFamily: 'var(--font-mono)' }}>{store.since}</span></Fact>
      </div>
      <div><Button size="sm" variant="secondary" onClick={onOpen}>Open detail</Button></div>
    </div>
  )
}

function StoreDrawer({ store, onClose }: { store: Store; onClose: () => void }) {
  const { toast } = useToast()
  const [name, setName] = useState(store.name)
  return (
    <div style={{ fontFamily: 'var(--font-sans)', display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderBottom: '1px solid var(--color-glass-border)' }}>
        <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--color-accent)', flex: 1 }}>{store.id} · {store.name}</span>
        <Button variant="ghost" size="xs" icon={<TbX />} aria-label="Close detail" title="Close" onClick={onClose} />
      </div>
      <div style={{ padding: 'var(--space-md)', display: 'flex', flexDirection: 'column', gap: 'var(--space-md)', fontSize: 12 }}>
        <div className="plaza-field"><Label htmlFor="drawer-name">Storefront name</Label><Input id="drawer-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
          <Badge color={STATUS_COLOR[store.status]}>{store.status}</Badge>
          <Badge color="blue" outline>{store.floor}</Badge>
          <Badge color="brand" outline>{store.category}</Badge>
        </div>
        <Disclosure label="Location">
          <div style={{ paddingLeft: 20, fontFamily: 'var(--font-mono)', color: 'var(--color-text-secondary)' }}>
            lat {store.latitude.toFixed(4)} · lon {store.longitude.toFixed(4)}
          </div>
        </Disclosure>
        <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
          <Button size="sm" disabled={name.trim() === '' || name === store.name} onClick={() => toast({ variant: 'success', message: `Renamed to ${name}.` })}>Save</Button>
          <Button size="sm" variant="secondary" onClick={() => setName(store.name)}>Reset</Button>
        </div>
      </div>
    </div>
  )
}

function NewStoreModal({ onClose }: { onClose: () => void }) {
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [floor, setFloor] = useState<string | null>('L1')
  return (
    <Modal title="New storefront" onClose={onClose} width={440} resizable={false}>
      <div className="plaza-field"><Label htmlFor="new-name">Name</Label><Input id="new-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Neon Planet Laser Tag" autoFocus /></div>
      <div className="plaza-field">
        <Label htmlFor="new-floor">Floor</Label>
        <Select id="new-floor" ariaLabel="Floor" value={floor} onChange={setFloor} options={[{ value: 'L1', label: 'Level 1' }, { value: 'L2', label: 'Level 2' }]} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-sm)' }}>
        <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button size="sm" disabled={name.trim() === ''} onClick={() => { toast({ variant: 'success', message: `${name} leased on ${floor}.` }); onClose() }}>Lease</Button>
      </div>
    </Modal>
  )
}
