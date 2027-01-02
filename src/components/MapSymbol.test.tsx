// @vitest-environment jsdom
/** The layered map symbol: its helpers, preview, editor and favorites. */
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TbAnchor, TbPlane } from 'react-icons/tb'
import { dragMapSymbolLayer } from './MapSymbolCanvas.js'
import { MapSymbolEditor, type MapSymbolEditorProps } from './MapSymbolEditor.js'
import { MapSymbolFavorites } from './MapSymbolFavorites.js'
import { MapSymbolIconPicker } from './MapSymbolIconPicker.js'
import { MapSymbolPreview } from './MapSymbolPreview.js'
import {
  copyMapSymbolLayer, mapSymbolLayerLabel, mapSymbolLayerTransform, newMapSymbolIcon, newMapSymbolShape, sameMapSymbol,
  type MapSymbolIcon, type MapSymbolLayer,
} from './MapSymbol.helpers.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const ICONS: MapSymbolIcon[] = [
  { name: 'anchor', label: 'Anchor', category: 'Maritime', Icon: TbAnchor },
  { name: 'plane', label: 'Plane', category: 'Air', Icon: TbPlane },
]
const shape = { ...newMapSymbolShape([], 'diamond'), id: 'base', size: 100 }
const icon = { ...newMapSymbolIcon([], 'anchor'), id: 'glyph' }
const SYMBOL: MapSymbolLayer[] = [icon, shape]
const COLOR = '#ffb454'

let host: HTMLDivElement
let root: Root
beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  localStorage.clear()
})

const byLabel = (label: string) => document.querySelector<HTMLElement>(`[aria-label="${label}"]`)!
const click = (el: HTMLElement) => act(() => el.click())
const button = (text: string) => [...document.querySelectorAll('button')].find(b => b.textContent === text)!
function type(input: HTMLElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('symbol helpers', () => {
  it('gives every added or copied layer an id of its own', () => {
    const a = newMapSymbolShape([], 'circle')
    const b = newMapSymbolIcon([a], 'plane')
    const c = copyMapSymbolLayer([a, b], a)
    expect(new Set([a.id, b.id, c.id]).size).toBe(3)
  })

  it('compares symbols by look, not by layer id', () => {
    expect(sameMapSymbol(SYMBOL, SYMBOL.map((l, i) => ({ ...l, id: `other-${i}` })))).toBe(true)
    expect(sameMapSymbol(SYMBOL, [...SYMBOL].reverse())).toBe(false)
    expect(sameMapSymbol(SYMBOL, [{ ...icon, size: 51 }, shape])).toBe(false)
  })

  it('names a layer by its shape or icon', () => {
    expect(SYMBOL.map(l => mapSymbolLayerLabel(l, ICONS))).toEqual(['Anchor', 'Diamond'])
  })

  it('turns a layer about its own centre, and with the heading about the symbol\'s', () => {
    const l = { ...shape, x: 10, y: 20, rotation: 30 }
    expect(mapSymbolLayerTransform(l, 100, 90)).toBe('translate(10 -20) rotate(30)')
    expect(mapSymbolLayerTransform({ ...l, turnsWithHeading: true }, 100, 90)).toBe('rotate(90) translate(10 -20) rotate(30)')
  })
})

describe('MapSymbolPreview', () => {
  it('draws the shown layers bottom to top, the style colour where a layer has none', () => {
    act(() => root.render(<MapSymbolPreview layers={[...SYMBOL, { ...shape, id: 'gone', hidden: true }]} icons={ICONS} color={COLOR} aria-label="Port" />))
    const layers = byLabel('Port').querySelectorAll(':scope > g')
    expect(layers).toHaveLength(2)
    expect(layers[0].querySelector('path')!.getAttribute('fill')).toBe(COLOR)
    expect(layers[1].querySelector('svg')).not.toBeNull()
  })

  it('draws a symbol smaller when a layer reaches past the tile', () => {
    const drawn = (y: number) => {
      act(() => root.render(<MapSymbolPreview layers={[{ ...shape, size: 50, x: 0, y }]} icons={ICONS} color={COLOR} size={100} aria-label="Port" />))
      return byLabel('Port').querySelector(':scope > g')!.getAttribute('transform')
    }
    expect(drawn(0)).toBe('translate(0 0) rotate(0)')
    // 66% up plus half of 50% is 0.91 of the symbol, which the tile's 47 px reach holds at 51.6 px.
    expect(parseFloat(/translate\(0 (-[\d.]+)\)/.exec(drawn(66)!)![1])).toBeCloseTo(-0.66 * (47 / 0.91), 3)
  })
})

describe('dragging on the canvas', () => {
  it('moves by the pointer\'s travel and catches on the centre lines', () => {
    expect(dragMapSymbolLayer('move', shape, { x: 5, y: 5 }, { x: 25, y: 6 })).toEqual({ x: 20, y: 0 })
  })
  it('resizes about the layer\'s centre, in its turned frame, within the limits', () => {
    expect(dragMapSymbolLayer('resize', shape, { x: 0, y: 0 }, { x: 40, y: 40 })).toEqual({ size: 80 })
    // Turned 45°, the top-right corner sits straight right.
    expect(dragMapSymbolLayer('resize', { ...shape, rotation: 45 }, { x: 0, y: 0 }, { x: 40 * Math.SQRT2, y: 0 })).toEqual({ size: 80 })
    expect(dragMapSymbolLayer('resize', shape, { x: 0, y: 0 }, { x: 400, y: 0 })).toEqual({ size: 150 })
  })
  it('turns to the pointer, clockwise from up, catching on 15° steps', () => {
    expect(dragMapSymbolLayer('rotate', shape, { x: 0, y: 0 }, { x: 50, y: 0 })).toEqual({ rotation: 90 })
    expect(dragMapSymbolLayer('rotate', shape, { x: 0, y: 0 }, { x: 0.05, y: 1 })).toEqual({ rotation: 0 })
  })
})

describe('MapSymbolEditor', () => {
  const props = (over: Partial<MapSymbolEditorProps> = {}): MapSymbolEditorProps =>
    ({ layers: SYMBOL, icons: ICONS, color: COLOR, onApply: vi.fn(), onClose: vi.fn(), ...over })
  const open = (over: Partial<MapSymbolEditorProps> = {}) => {
    const p = props(over)
    act(() => root.render(<MapSymbolEditor {...p} />))
    return p
  }
  const applied = (p: MapSymbolEditorProps) => {
    click(button('Apply'))
    return vi.mocked(p.onApply).mock.lastCall![0]
  }

  it('edits the selected layer and hands the symbol over on Apply only', () => {
    const p = open()
    click(button('Diamond'))
    click(byLabel('Hexagon'))
    type(byLabel('Horizontal position'), '12')
    type(byLabel('Rotation'), '500')
    expect(p.onApply).not.toHaveBeenCalled()
    expect(applied(p)).toEqual([icon, { ...shape, shape: 'hexagon', x: 12, rotation: 180 }])
  })

  it('keeps what is typed until the field is left, and ignores what is no number', () => {
    const p = open()
    const x = byLabel('Horizontal position') as HTMLInputElement
    type(x, '-')
    expect(x.value).toBe('-')
    act(() => { x.dispatchEvent(new FocusEvent('focusout', { bubbles: true })) })
    expect(x.value).toBe('0')
    expect(applied(p)).toEqual(SYMBOL)
  })

  it('adds, copies, hides and deletes layers, and keeps the last one', () => {
    const p = open()
    click(byLabel('Add layer'))
    click(document.querySelector<HTMLElement>('[role="option"]')!)
    click(byLabel('Duplicate layer'))
    click(byLabel('Hide Anchor'))
    expect(applied(p).map(l => [l.kind, l.hidden])).toEqual([['shape', false], ['shape', false], ['icon', true], ['shape', false]])
    for (let i = 0; i < 3; i++) click(byLabel('Delete layer'))
    expect(applied(p)).toHaveLength(1)
    expect((byLabel('Delete layer') as HTMLButtonElement).disabled).toBe(true)
  })

  it('finds an icon by name in the list under the Icon field; Escape closes only the list', () => {
    const p = open()
    click(byLabel('Icon: Anchor'))
    type(byLabel('Search icons'), 'zzz')
    expect(byLabel('Choose an icon').textContent).toContain('No icons match')
    act(() => { byLabel('Search icons').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    expect(byLabel('Choose an icon')).toBeNull()
    expect(p.onClose).not.toHaveBeenCalled()
    click(byLabel('Icon: Anchor'))
    type(byLabel('Search icons'), 'pla')
    click(byLabel('Plane'))
    expect(applied(p)[0]).toMatchObject({ icon: 'plane' })
  })

  it('a fixed colour starts at the style\'s, and going back clears it', () => {
    const p = open({ layers: [shape] })
    const select = byLabel('Color') as HTMLSelectElement
    const choose = (v: string) => act(() => {
      select.value = v
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    choose('fixed')
    expect(applied(p)[0].color).toBe(COLOR)
    choose('style')
    expect(applied(p)[0].color).toBeNull()
  })

  it('has a star only where favorites are kept, filled while the draft is one of them', () => {
    open()
    expect(byLabel('Save to favorites')).toBeNull()
    const over = { favorites: [{ id: 'f1', layers: SYMBOL }], onSaveFavorite: vi.fn(), onRemoveFavorite: vi.fn() }
    open(over)
    click(byLabel('Remove from favorites'))
    expect(over.onRemoveFavorite).toHaveBeenCalledWith('f1')
    type(byLabel('Vertical position'), '9')
    click(byLabel('Save to favorites'))
    expect(over.onSaveFavorite).toHaveBeenCalledWith([{ ...icon, y: 9 }, shape])
  })
})

describe('MapSymbolFavorites', () => {
  const favorites = [{ id: 'f1', layers: SYMBOL }, { id: 'f2', layers: [shape] }]
  const render = (over = {}) => {
    const onPick = vi.fn()
    act(() => root.render(<MapSymbolFavorites favorites={favorites} icons={ICONS} color={COLOR} onPick={onPick} {...over} />))
    click(button('Favorites'))
    return onPick
  }

  it('marks the symbol in use, hands over the one picked and closes', () => {
    const onPick = render({ current: SYMBOL })
    expect(byLabel('Favorite 1').getAttribute('aria-pressed')).toBe('true')
    click(byLabel('Favorite 2'))
    expect(onPick).toHaveBeenCalledWith([shape])
    expect(byLabel('Favorite symbols')).toBeNull()
  })

  it.each([
    [{ favorites: [] }, 'No favorites yet'],
    [{ favorites: [], loading: true }, 'Loading'],
    [{ favorites: [], error: 'Could not load favorites' }, 'Could not load favorites'],
  ])('says why the grid is empty: %o', (over, text) => {
    render(over)
    expect(byLabel('Favorite symbols').textContent).toContain(text)
  })
})

describe('MapSymbolIconPicker', () => {
  const render = (value: string | null) => {
    const onChange = vi.fn()
    act(() => root.render(<MapSymbolIconPicker value={value} icons={ICONS} onChange={onChange} ariaLabel="Arrival" noneLabel="Symbol's own icon" />))
    return onChange
  }

  it('names what it shows, hands over the icon picked and closes', () => {
    const onChange = render(null)
    click(byLabel("Arrival: Symbol's own icon"))
    click(button('Air'))
    click(byLabel('Plane'))
    expect(onChange).toHaveBeenCalledWith('plane')
    expect(byLabel('Choose an icon')).toBeNull()
  })

  it("opens the chosen icon's category, then remembers which are open", () => {
    render('anchor')
    click(byLabel('Arrival: Anchor'))
    expect(byLabel('Anchor')).not.toBeNull()
    expect(byLabel('Plane')).toBeNull()
    click(button('Air'))
    click(button('Maritime'))
    click(byLabel('Arrival: Anchor'))
    click(byLabel('Arrival: Anchor'))
    expect(byLabel('Plane')).not.toBeNull()
    expect(byLabel('Anchor')).toBeNull()
  })

  it('a search shows matches in closed categories and leaves them closed', () => {
    render('anchor')
    click(byLabel('Arrival: Anchor'))
    type(byLabel('Search icons'), 'pla')
    expect(byLabel('Plane')).not.toBeNull()
    type(byLabel('Search icons'), '')
    expect(byLabel('Plane')).toBeNull()
  })

  it('goes back to no icon', () => {
    const onChange = render('anchor')
    click(byLabel('Arrival: Anchor'))
    click(button("Symbol's own icon"))
    expect(onChange).toHaveBeenCalledWith(null)
  })
})
