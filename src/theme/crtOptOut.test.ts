// @vitest-environment jsdom
/**
 * crtOptOut (#66): a map cuts itself out of vice's scanline layer through `--ui-crt-mask`, only
 * while the CRT layer is shown, and puts it back when it leaves.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { CRT_MASK_PROPERTY, crtMask, optOutOfCrt } from './crtOptOut.js'

/** The SVG inside a mask value ('' when there is none). */
const svgOf = (mask: string) => {
  const m = /^url\("data:image\/svg\+xml,(.*)"\)/.exec(mask)
  return m ? decodeURIComponent(m[1]) : ''
}

const CSS = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'styles', 'global.css'), 'utf-8')

describe('crtMask', () => {
  it('is none with nothing to cut', () => {
    expect(crtMask([], 800, 600)).toBe('none')
  })

  it('is a viewport-sized SVG mask with one black hole per rectangle', () => {
    const mask = crtMask([{ x: 10, y: 20, width: 300, height: 200 }, { x: 400, y: 0, width: 50, height: 60 }], 800, 600)
    expect(mask.endsWith(' 0 0 / 100% 100% no-repeat')).toBe(true)
    const svg = svgOf(mask)
    expect(svg).toContain("viewBox='0 0 800 600'")
    expect(svg).toContain("<rect x='10' y='20' width='300' height='200' fill='black'/>")
    expect(svg).toContain("<rect x='400' y='0' width='50' height='60' fill='black'/>")
    expect(svg).toContain("<rect width='800' height='600' fill='white'/>")
  })
})

describe('the CSS wiring', () => {
  it('html::after (scanlines and flicker) reads the mask; html::before (grain) does not', () => {
    const bodies = (sel: string) => [...CSS.matchAll(new RegExp(`^${sel} \\{([^}]*)\\}`, 'gm'))].map((m) => m[1])
    const after = bodies('html::after').find((b) => b.includes('--look-crt-display'))!
    expect(after).toContain('mask: var(--ui-crt-mask, none)')
    expect(after).toContain('-webkit-mask: var(--ui-crt-mask, none)')
    const before = bodies('html::before').find((b) => b.includes('--look-noise-display'))!
    expect(before).not.toContain('mask')
  })

  it('the opt-out never raises anything: no z-index is involved', () => {
    expect(CSS).not.toMatch(/--ui-crt-mask[^;]*z-index/)
  })
})

describe('optOutOfCrt', () => {
  let frames: FrameRequestCallback[] = []
  const root = document.documentElement
  const mask = () => root.style.getPropertyValue(CRT_MASK_PROPERTY)
  const runFrame = () => {
    const pending = frames
    frames = []
    for (const f of pending) f(0)
  }
  // MutationObserver callbacks are microtasks.
  const settle = () => new Promise((r) => setTimeout(r, 0))

  function el(rect: { left: number; top: number; width: number; height: number }) {
    const e = document.createElement('div')
    document.body.appendChild(e)
    vi.spyOn(e, 'getBoundingClientRect').mockImplementation(() => ({
      ...rect,
      x: rect.left,
      y: rect.top,
      right: rect.left + rect.width,
      bottom: rect.top + rect.height,
      toJSON() {},
    }))
    return e
  }

  beforeEach(() => {
    frames = []
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f))
    vi.stubGlobal('cancelAnimationFrame', () => {
      frames = []
    })
    vi.stubGlobal('innerWidth', 1000)
    vi.stubGlobal('innerHeight', 800)
    const style = document.createElement('style')
    style.id = 'looks'
    style.textContent = '[data-look="vice"] { --look-crt-display: block; } [data-look="vaporwave"] { --look-crt-display: none; }'
    document.head.appendChild(style)
  })

  afterEach(() => {
    document.getElementById('looks')?.remove()
    document.body.innerHTML = ''
    delete root.dataset.look
    root.style.removeProperty(CRT_MASK_PROPERTY)
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('cuts the element out under vice, and puts it back when it opts back in', () => {
    root.dataset.look = 'vice'
    const release = optOutOfCrt(el({ left: 10.4, top: 20.6, width: 300, height: 200 }))
    expect(svgOf(mask())).toContain("<rect x='10' y='20' width='301' height='201' fill='black'/>")
    release()
    expect(mask()).toBe('')
    expect(frames).toEqual([])
  })

  it('does nothing in a look without the CRT layer, and starts when vice is picked', async () => {
    root.dataset.look = 'vaporwave'
    const release = optOutOfCrt(el({ left: 0, top: 0, width: 100, height: 100 }))
    expect(mask()).toBe('')
    expect(frames).toEqual([])
    root.dataset.look = 'vice'
    await settle()
    expect(mask()).toContain('data:image/svg+xml')
    root.dataset.look = 'vaporwave'
    await settle()
    expect(mask()).toBe('')
    release()
  })

  it('follows the element as it moves, rewriting only on change, and clips it to the viewport', () => {
    root.dataset.look = 'vice'
    const rect = { left: 0, top: 0, width: 100, height: 100 }
    const e = el(rect)
    const release = optOutOfCrt(e)
    const first = mask()
    runFrame()
    expect(mask()).toBe(first)
    rect.top = 750
    runFrame()
    expect(svgOf(mask())).toContain("<rect x='0' y='750' width='100' height='50' fill='black'/>")
    rect.top = 900
    runFrame()
    expect(mask()).toBe('')
    release()
  })

  it('clips the hole to a scrolling ancestor, so chrome above a scrolled map keeps its scanlines', () => {
    root.dataset.look = 'vice'
    const scroller = document.createElement('main')
    scroller.style.overflowY = 'auto'
    document.body.appendChild(scroller)
    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 50, right: 1000, bottom: 800, width: 1000, height: 750, x: 0, y: 50, toJSON() {} })
    const map = el({ left: 0, top: 0, width: 200, height: 200 })
    scroller.appendChild(map)
    const release = optOutOfCrt(map)
    expect(svgOf(mask())).toContain("<rect x='0' y='50' width='200' height='150' fill='black'/>")
    release()
  })
})
