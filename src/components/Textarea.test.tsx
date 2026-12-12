// @vitest-environment jsdom
/**
 * Textarea tests — React 19 createRoot + act + native DOM events (project convention).
 */
import { createRoot } from 'react-dom/client'
import { act, useState } from 'react'
import { describe, it, expect, afterEach } from 'vitest'
import { Textarea } from './Textarea.js'
import type { TextareaProps } from './Textarea.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: Array<() => void> = []
afterEach(() => {
  cleanups.splice(0).forEach((f) => f())
})

function render(props: Partial<TextareaProps> = {}) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  function Host() {
    const [value, setValue] = useState('')
    return <Textarea aria-label="Instructions" value={value} onChange={(e) => setValue(e.target.value)} {...props} />
  }
  act(() => root.render(<Host />))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
  const el = container.querySelector('textarea')
  if (!el) throw new Error('no textarea rendered')
  return el
}

function type(el: HTMLTextAreaElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
  act(() => {
    setter?.call(el, text)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('Textarea', () => {
  it('shares the canonical input class and starts six rows tall', () => {
    const el = render()
    expect(el.className).toBe('ui-input')
    expect(el.rows).toBe(6)
    expect(el.style.resize).toBe('vertical')
  })

  it('keeps line breaks the user types', () => {
    const el = render()
    type(el, 'RULES:\n1. Facts only.')
    expect(el.value).toBe('RULES:\n1. Facts only.')
  })

  it('sets the monospace face when mono is on', () => {
    expect(render({ mono: true }).style.fontFamily).toBe('var(--font-mono)')
    expect(render().style.fontFamily).toBe('var(--font-sans)')
  })

  it('turns the border destructive on error', () => {
    expect(render({ error: true }).style.border).toContain('var(--color-destructive)')
  })

  it('dims and blocks a disabled field', () => {
    const el = render({ disabled: true })
    expect(el.disabled).toBe(true)
    expect(el.style.opacity).toBe('0.4')
  })

  it('keeps a caller class beside its own', () => {
    expect(render({ className: 'extra' }).className).toBe('ui-input extra')
  })
})
