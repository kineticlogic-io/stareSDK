// @vitest-environment jsdom
/**
 * Select tests — React 19 createRoot + act + native DOM events (project convention).
 */
import { createRoot } from 'react-dom/client'
import { act, createRef } from 'react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { Select } from './Select.js'
import type { SelectProps } from './Select.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: Array<() => void> = []
afterEach(() => {
  cleanups.splice(0).forEach((f) => f())
})

const OPTIONS = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Bravo', disabled: true },
]

function render(props: Partial<SelectProps>) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() =>
    root.render(<Select options={OPTIONS} value={null} onChange={() => {}} ariaLabel="Pick" {...props} />),
  )
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
  return container.querySelector('select') as HTMLSelectElement
}

function choose(select: HTMLSelectElement, value: string) {
  act(() => {
    select.value = value
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

describe('Select', () => {
  it('renders labelled options, disabled flags and the accessible name', () => {
    const select = render({})
    expect(select.getAttribute('aria-label')).toBe('Pick')
    const opts = Array.from(select.options)
    expect(opts.map((o) => o.textContent)).toEqual(['Alpha', 'Bravo'])
    expect(opts[1].disabled).toBe(true)
  })

  it('reports the chosen value, and the placeholder as null', () => {
    const onChange = vi.fn()
    const select = render({ onChange, placeholder: 'None', value: 'a' })
    expect(select.options[0].value).toBe('')
    expect(select.options[0].textContent).toBe('None')
    choose(select, '')
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('passes the form attributes and ref through to the native select', () => {
    const ref = createRef<HTMLSelectElement>()
    const select = render({ id: 'role', name: 'role', required: true, title: 'Role', ref })
    expect(select.id).toBe('role')
    expect(select.name).toBe('role')
    expect(select.required).toBe(true)
    expect(select.title).toBe('Role')
    expect(ref.current).toBe(select)
  })

  it('merges the caller style over the defaults', () => {
    const select = render({ style: { height: 24, width: 'auto' } })
    expect(select.style.height).toBe('24px')
    expect(select.style.width).toBe('auto')
  })
})

describe('Select searchable', () => {
  const MANY = [
    { value: 'F16', label: 'F-16 Fighting Falcon' },
    { value: 'F35', label: 'F-35 Lightning II' },
    { value: 'SU27', label: 'Su-27 Flanker' },
    { value: 'OLD', label: 'Retired type', disabled: true },
  ]

  function renderSearch(props: Partial<SelectProps>) {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    act(() => root.render(<Select options={MANY} value={null} onChange={() => {}} ariaLabel="Type" searchable {...props} />))
    cleanups.push(() => {
      act(() => root.unmount())
      container.remove()
    })
    return container
  }

  const input = (c: HTMLElement) => c.querySelector('input[role="combobox"]') as HTMLInputElement
  const rows = (c: HTMLElement) => Array.from(c.querySelectorAll('[role="option"]')).map(o => o.textContent)
  function type(el: HTMLInputElement, text: string) {
    act(() => {
      el.focus()
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, text)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
  const key = (el: HTMLElement, k: string) => act(() => { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })) })

  it('shows the chosen label, and narrows the list by label or value as the user types', () => {
    const c = renderSearch({ value: 'F35' })
    expect(input(c).value).toBe('F-35 Lightning II')
    type(input(c), 'f-')
    expect(rows(c)).toEqual(['F-16 Fighting Falcon', 'F-35 Lightning II'])
    type(input(c), 'su27')
    expect(rows(c)).toEqual(['Su-27 Flanker'])
  })

  it('picks the highlighted option with the arrow keys and Enter', () => {
    const onChange = vi.fn()
    const c = renderSearch({ onChange })
    type(input(c), 'f')
    key(input(c), 'ArrowDown')
    key(input(c), 'Enter')
    expect(onChange).toHaveBeenCalledWith('F35')
    expect(rows(c)).toEqual([])
  })

  it('offers the placeholder as null, never picks a disabled option, and Escape closes unchanged', () => {
    const onChange = vi.fn()
    const c = renderSearch({ onChange, placeholder: '(empty)', value: 'F16' })
    type(input(c), '')
    expect(rows(c)[0]).toBe('(empty)')
    act(() => { (c.querySelectorAll('[role="option"]')[4] as HTMLElement).click() })
    expect(onChange).not.toHaveBeenCalled()
    act(() => { (c.querySelectorAll('[role="option"]')[0] as HTMLElement).click() })
    expect(onChange).toHaveBeenCalledWith(null)
    type(input(c), 'su')
    key(input(c), 'Escape')
    expect(rows(c)).toEqual([])
    expect(input(c).value).toBe('F-16 Fighting Falcon')
  })

  it('lists at most 200 matches and says how many matched', () => {
    const options = Array.from({ length: 250 }, (_, i) => ({ value: String(i), label: `Value ${i}` }))
    const c = renderSearch({ options })
    type(input(c), 'value')
    expect(rows(c)).toHaveLength(200)
    expect(c.textContent).toContain('200 of 250 shown. Type to narrow.')
  })
})
