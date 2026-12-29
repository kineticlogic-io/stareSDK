// @vitest-environment jsdom
/** MapReferencePoint — the pulsing ring, the marker and its ×. */
import { createRoot, type Root } from 'react-dom/client'
import { act, type ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MapReferencePoint } from './MapReferencePoint.js'

let root: Root
let container: HTMLDivElement
const ring = () => container.querySelector<HTMLElement>('.ui-map-reference__ring')
const dismiss = () => container.querySelector<HTMLButtonElement>('button[aria-label="Dismiss marker"]')
const endRing = () => act(() => { vi.advanceTimersByTime(3000) })
const show = (props: Partial<ComponentProps<typeof MapReferencePoint>> = {}) =>
  act(() => root.render(<MapReferencePoint color="gold" {...props} />))

beforeEach(() => {
  vi.useFakeTimers()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.useRealTimers()
})

describe('MapReferencePoint', () => {
  it('pulses a ring in the given colour, then says it has ended', () => {
    const onFlashEnd = vi.fn()
    show({ onFlashEnd })
    expect(ring()!.style.borderColor).toBe('gold')
    endRing()
    expect(ring()).toBeNull()
    expect(onFlashEnd).toHaveBeenCalledTimes(1)
  })

  it('shows no marker or × for a point that is only flashed', () => {
    show({ onDismiss: vi.fn() })
    expect(container.querySelector('.ui-map-reference__marker')).toBeNull()
    expect(dismiss()).toBeNull()
  })

  it('keeps the marker after the ring, and its × dismisses it without reaching the map', () => {
    const onDismiss = vi.fn()
    const map = { down: vi.fn(), click: vi.fn() }
    document.body.addEventListener('mousedown', map.down)
    document.body.addEventListener('click', map.click)
    show({ marker: <svg data-testid="pin" />, onDismiss })
    endRing()
    expect(container.querySelector('[data-testid="pin"]')).not.toBeNull()
    act(() => {
      dismiss()!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      dismiss()!.click()
    })
    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(map.down).not.toHaveBeenCalled()
    expect(map.click).not.toHaveBeenCalled()
    document.body.removeEventListener('mousedown', map.down)
    document.body.removeEventListener('click', map.click)
  })
})
