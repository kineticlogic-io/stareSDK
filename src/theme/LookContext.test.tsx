// @vitest-environment jsdom
/**
 * Look tests (#52) — the `look` half of ThemeProvider, mirroring ThemeContext.test.tsx's theme
 * cases one for one: the `look` localStorage key is untrusted input, validated against the exact
 * three-value allowlist before it reaches `<html data-look>`, falling back to 'standard'.
 *
 * Kept in its own file so ThemeContext.test.tsx (the theme's own contract) stays untouched.
 */

import { createRoot } from 'react-dom/client'
import { act, useEffect } from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ThemeProvider } from './ThemeContext.js'
import type { ThemeContextValue } from './ThemeContext.js'
import { useTheme } from './useTheme.js'
import type { LookName } from '../styles/chromeTheme.js'

const holder: { current: ThemeContextValue | null } = { current: null }

function Consumer() {
  const value = useTheme()
  useEffect(() => {
    holder.current = value
  })
  return null
}

function renderProvider() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <ThemeProvider>
        <Consumer />
      </ThemeProvider>,
    )
  })
  return () => {
    act(() => { root.unmount() })
    container.remove()
  }
}

function reset() {
  window.localStorage.clear()
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.look
  holder.current = null
}

describe('ThemeProvider look (#52)', () => {
  let unmounts: Array<() => void> = []
  const mount = () => { unmounts.push(renderProvider()) }

  beforeEach(reset)
  afterEach(() => {
    unmounts.forEach(fn => fn())
    unmounts = []
    reset()
    vi.restoreAllMocks()
  })

  it('defaults to standard when nothing is stored, and leaves the theme default alone', () => {
    mount()
    expect(document.documentElement.dataset.look).toBe('standard')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(holder.current?.look).toBe('standard')
  })

  it.each<LookName>(['standard', 'vaporwave', 'vice'])('restores a stored %s look', (look) => {
    window.localStorage.setItem('look', look)
    mount()
    expect(document.documentElement.dataset.look).toBe(look)
    expect(holder.current?.look).toBe(look)
  })

  it('look and theme are independent: vice + light both restore', () => {
    window.localStorage.setItem('look', 'vice')
    window.localStorage.setItem('theme', 'light')
    mount()
    expect(document.documentElement.dataset.look).toBe('vice')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it.each(['', 'VICE', 'Vaporwave', 'dark', 'system', '"><script>alert(1)</script>'])(
    'an invalid stored look %j paints standard and never reaches the DOM',
    (raw) => {
      window.localStorage.setItem('look', raw)
      mount()
      expect(document.documentElement.dataset.look).toBe('standard')
      expect(document.documentElement.outerHTML).not.toContain('<script>')
    },
  )

  it('setLook() paints without touching the look key (live preview)', () => {
    window.localStorage.setItem('look', 'standard')
    mount()
    act(() => { holder.current?.setLook('vaporwave') })
    expect(document.documentElement.dataset.look).toBe('vaporwave')
    expect(window.localStorage.getItem('look')).toBe('standard')
  })

  it('commitLook() paints AND writes the look key, and leaves the theme key alone', () => {
    window.localStorage.setItem('theme', 'light')
    mount()
    act(() => { holder.current?.commitLook('vice') })
    expect(document.documentElement.dataset.look).toBe('vice')
    expect(window.localStorage.getItem('look')).toBe('vice')
    expect(window.localStorage.getItem('theme')).toBe('light')
  })

  it('setLook()/commitLook() ignore a value outside the allowlist (untyped callers)', () => {
    mount()
    act(() => { holder.current?.commitLook('vaporwave') })
    act(() => { holder.current?.setLook('bogus' as LookName) })
    act(() => { holder.current?.commitLook('bogus' as LookName) })
    expect(document.documentElement.dataset.look).toBe('vaporwave')
    expect(window.localStorage.getItem('look')).toBe('vaporwave')
  })

  it('commitTheme() still works with a non-standard look and does not change the look', () => {
    window.localStorage.setItem('look', 'vaporwave')
    mount()
    act(() => { holder.current?.commitTheme('light') })
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.dataset.look).toBe('vaporwave')
  })

  it('mounts and paints standard when localStorage.getItem throws (Safari private mode)', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
    mount()
    expect(document.documentElement.dataset.look).toBe('standard')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('commitLook() still paints when localStorage.setItem throws', () => {
    mount()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    act(() => { holder.current?.commitLook('vice') })
    expect(document.documentElement.dataset.look).toBe('vice')
  })
})
