// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { describe, it, expect, afterEach } from 'vitest'
import { Aesthetic } from './Aesthetic.js'
import { toFullwidth } from './Aesthetic.helpers.js'
import { ThemeProvider } from '../theme/ThemeContext.js'
import type { LookName } from '../styles/chromeTheme.js'

function render(look: LookName, tagline?: string) {
  window.localStorage.setItem('look', look)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  act(() => {
    root.render(
      <ThemeProvider>
        <Aesthetic tagline={tagline}>Plaza Ops 95</Aesthetic>
      </ThemeProvider>,
    )
  })
  return { host, done: () => { act(() => root.unmount()); host.remove() } }
}

describe('toFullwidth', () => {
  it('maps printable ASCII and spaces to fullwidth forms', () => {
    expect(toFullwidth('Plaza Ops 95!')).toBe('Ｐｌａｚａ　Ｏｐｓ　９５！')
  })
  it('leaves non-ASCII alone', () => {
    expect(toFullwidth('ヴェイパー é')).toBe('ヴェイパー　é')
  })
})

describe('Aesthetic', () => {
  let cleanup: Array<() => void> = []
  afterEach(() => { cleanup.forEach((f) => f()); cleanup = []; window.localStorage.clear() })

  it.each<LookName>(['standard', 'vaporwave'])('renders plain text and no tagline in %s', (look) => {
    const { host, done } = render(look, 'ヴェイパーウェイヴ')
    cleanup.push(done)
    expect(host.textContent).toBe('Plaza Ops 95')
  })

  it('goes fullwidth with its tagline in vice, keeping plain text for screen readers', () => {
    const { host, done } = render('vice', 'ヴェイパーウェイヴ')
    cleanup.push(done)
    const hidden = host.querySelectorAll('[aria-hidden="true"]')
    expect([...hidden].map((n) => n.textContent)).toEqual(['Ｐｌａｚａ　Ｏｐｓ　９５', 'ヴェイパーウェイヴ'])
    const visible = [...host.querySelectorAll('span span')].filter((n) => !n.closest('[aria-hidden="true"]'))
    expect(visible.map((n) => n.textContent)).toEqual(['Plaza Ops 95'])
  })
})
