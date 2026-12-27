// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ResizableSidePanel } from './ResizableSidePanel.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: Array<() => void> = []
beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanups.splice(0).forEach((f) => f())
})

/** Renders the panel at the right of a row 1,000 px wide that starts 100 px from the left. */
function render(props: Partial<React.ComponentProps<typeof ResizableSidePanel>> = {}) {
  const row = document.createElement('div')
  row.getBoundingClientRect = () => ({ left: 100, right: 1100, width: 1000, top: 0, bottom: 500, height: 500, x: 100, y: 0, toJSON: () => ({}) })
  document.body.appendChild(row)
  const root = createRoot(row)
  act(() => root.render(<ResizableSidePanel side="right" defaultPercent={30} handleLabel="Resize Sources" {...props}>Sources</ResizableSidePanel>))
  cleanups.push(() => {
    act(() => root.unmount())
    row.remove()
  })
  const handle = row.querySelector<HTMLElement>('[role="separator"]')!
  const width = () => Number(handle.getAttribute('aria-valuenow'))
  const pointer = (type: string, clientX: number) => act(() => { handle.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX })) })
  const key = (name: string) => act(() => { handle.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: name })) })
  return { row, handle, width, pointer, key }
}

describe('ResizableSidePanel', () => {
  it('starts at its default share of the row', () => {
    const { row, width, handle } = render()
    expect(width()).toBe(30)
    expect((row.firstElementChild as HTMLElement).style.flex).toBe('0 0 30%')
    expect(handle.getAttribute('aria-label')).toBe('Resize Sources')
  })

  it('follows a drag of its handle as a share of the row, and keeps it', () => {
    const { width, pointer } = render({ storageKey: 'panel.width' })
    pointer('pointerdown', 800)
    pointer('pointermove', 600)
    expect(width()).toBe(50)
    pointer('pointerup', 700)
    expect(width()).toBe(40)
    expect(localStorage.getItem('panel.width')).toBe('40')
  })

  it('ignores pointer moves outside a drag', () => {
    const { width, pointer } = render()
    pointer('pointermove', 600)
    expect(width()).toBe(30)
  })

  it('stays inside its limits', () => {
    const { width, pointer } = render({ minPercent: 20, maxPercent: 60 })
    pointer('pointerdown', 800)
    pointer('pointermove', 150)
    expect(width()).toBe(60)
    pointer('pointermove', 1090)
    expect(width()).toBe(20)
  })

  it('moves with the arrow keys the way they point, and to its limits with Home and End', () => {
    const { width, key } = render({ storageKey: 'panel.width' })
    key('ArrowLeft')
    expect(width()).toBe(31)
    key('ArrowRight')
    key('ArrowRight')
    expect(width()).toBe(29)
    key('End')
    expect(width()).toBe(70)
    key('Home')
    expect(width()).toBe(15)
    expect(localStorage.getItem('panel.width')).toBe('15')
  })

  it('a left panel widens as its handle moves right', () => {
    const { width, pointer, key } = render({ side: 'left' })
    pointer('pointerdown', 400)
    pointer('pointermove', 600)
    expect(width()).toBe(50)
    key('ArrowRight')
    expect(width()).toBe(51)
  })

  it('opens at the stored share, held to its limits', () => {
    localStorage.setItem('panel.width', '90')
    expect(render({ storageKey: 'panel.width' }).width()).toBe(70)
  })
})
