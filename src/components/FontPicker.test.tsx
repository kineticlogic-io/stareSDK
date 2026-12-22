// @vitest-environment jsdom
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FontPicker } from './FontPicker.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const FONTS = [
  { value: 'sans', label: 'Montserrat', family: 'Montserrat, sans-serif' },
  { value: 'mono', label: 'Roboto Mono', family: '"Roboto Mono", monospace' },
]
let host: HTMLDivElement
let root: Root
beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('FontPicker', () => {
  const options = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')]
  const open = () => {
    const onChange = vi.fn()
    act(() => root.render(<FontPicker value="sans" options={FONTS} onChange={onChange} />))
    act(() => host.querySelector('button')!.click())
    return onChange
  }

  it('shows each name in its own font and marks the chosen one', () => {
    open()
    expect(options().map(o => [o.textContent, o.style.fontFamily, o.getAttribute('aria-selected')])).toEqual([
      ['Montserrat', 'Montserrat, sans-serif', 'true'], ['Roboto Mono', '"Roboto Mono", monospace', 'false'],
    ])
  })

  it('says when its list opens, and not when it closes', () => {
    const onOpen = vi.fn()
    act(() => root.render(<FontPicker value="sans" options={FONTS} onChange={vi.fn()} onOpen={onOpen} />))
    expect(onOpen).not.toHaveBeenCalled()
    act(() => host.querySelector('button')!.click())
    act(() => host.querySelector('button')!.click())
    expect(onOpen).toHaveBeenCalledOnce()
  })

  it('moves with the arrow keys and reports a pick', () => {
    const onChange = open()
    act(() => options()[0].focus())
    act(() => { options()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })) })
    expect(document.activeElement).toBe(options()[1])
    act(() => options()[1].click())
    expect(onChange).toHaveBeenCalledWith('mono')
    expect(options()).toHaveLength(0)
  })
})
