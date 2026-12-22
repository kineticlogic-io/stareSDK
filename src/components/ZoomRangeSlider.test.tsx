// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ZoomRangeSlider } from './ZoomRangeSlider.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('ZoomRangeSlider', () => {
  it.each([
    ['minimum', [9, 19]],
    ['maximum', [0, 10]],
  ])('setting the %s to the current zoom keeps that zoom inside the range', (end, range) => {
    const host = document.body.appendChild(document.createElement('div'))
    const root = createRoot(host)
    const onChange = vi.fn()
    act(() => root.render(<ZoomRangeSlider minValue={0} maxValue={19} onChange={onChange} currentZoom={9.6} />))
    act(() => host.querySelector<HTMLButtonElement>(`button[aria-label="Set ${end} zoom to current map zoom"]`)!.click())
    expect(onChange).toHaveBeenCalledWith(...range)
    act(() => root.unmount())
    host.remove()
  })
})
