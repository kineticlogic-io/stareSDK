/**
 * @module crtOptOut
 *
 * Lets a map keep clear of vice's CRT layer (#66). Vice draws scanlines, a vignette and a slow
 * flicker over the whole page in one fixed overlay (`html::after`, above everything, modals
 * included), and a map under them is hard to read. An element that opts out gets a hole cut in
 * that overlay over its on-screen rectangle, through a CSS mask (`--ui-crt-mask`), so it keeps
 * vice's film grain (`html::before`) but loses the scanlines and flicker. The element itself
 * never moves in the stacking order: whatever sits above it (a modal, a popover, a toast) stays
 * above it. One known trade-off: that modal has no scanlines where it overlaps the hole.
 *
 * Nothing runs unless the CRT layer is shown (vice, in either theme) and at least one element
 * has opted out. Then a per-frame loop reads each element's rectangle, clipped to the viewport
 * and to its scrolling ancestors, and rewrites the mask only when one has moved. The layer's
 * state follows `<html data-look data-theme>` directly, so it works under any theme provider.
 *
 * `MapView` opts out on its own. Any other map container: `useCrtOptOut(ref)` in React, or
 * `optOutOfCrt(element)` (which returns the function that opts back in).
 */
import { useEffect, type RefObject } from 'react'

/** A rectangle in viewport pixels. */
export interface CrtRect {
  x: number
  y: number
  width: number
  height: number
}

/** The custom property `html::after` reads its mask from. */
export const CRT_MASK_PROPERTY = '--ui-crt-mask'

/**
 * The CSS `mask` value that cuts `rects` out of a `width` × `height` viewport, or `none` when
 * there is nothing to cut. Exported for tests.
 */
export function crtMask(rects: readonly CrtRect[], width: number, height: number): string {
  if (rects.length === 0 || width <= 0 || height <= 0) return 'none'
  // An SVG luminance mask: white keeps the layer, black cuts it, so overlapping holes just merge.
  const holes = rects.map((r) => `<rect x='${r.x}' y='${r.y}' width='${r.width}' height='${r.height}' fill='black'/>`).join('')
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}' viewBox='0 0 ${width} ${height}' preserveAspectRatio='none'>` +
    `<mask id='m'><rect width='${width}' height='${height}' fill='white'/>${holes}</mask>` +
    `<rect width='${width}' height='${height}' mask='url(%23m)'/></svg>`
  return `url("data:image/svg+xml,${svg.replace(/</g, '%3C').replace(/>/g, '%3E')}") 0 0 / 100% 100% no-repeat`
}

/** Whether the current look shows the CRT layer (vice sets `--look-crt-display: block`). */
function crtLayerShown(): boolean {
  return getComputedStyle(document.documentElement).getPropertyValue('--look-crt-display').trim() === 'block'
}

/** The ancestors that clip `el` (any overflow other than visible), nearest first. */
function clippingAncestors(el: Element): Element[] {
  const out: Element[] = []
  for (let a = el.parentElement; a && a !== document.documentElement && a !== document.body; a = a.parentElement) {
    const s = getComputedStyle(a)
    if (s.overflowX !== 'visible' || s.overflowY !== 'visible') out.push(a)
  }
  return out
}

/** `el`'s visible rectangle in whole viewport pixels, or null when none of it shows. */
function visibleRect(el: Element, clips: readonly Element[], vw: number, vh: number): CrtRect | null {
  const r = el.getBoundingClientRect()
  let [left, top, right, bottom] = [r.left, r.top, r.right, r.bottom]
  for (const c of clips) {
    const b = c.getBoundingClientRect()
    left = Math.max(left, b.left)
    top = Math.max(top, b.top)
    right = Math.min(right, b.right)
    bottom = Math.min(bottom, b.bottom)
  }
  const x = Math.max(0, Math.floor(left))
  const y = Math.max(0, Math.floor(top))
  const w = Math.min(vw, Math.ceil(right)) - x
  const h = Math.min(vh, Math.ceil(bottom)) - y
  return w > 0 && h > 0 ? { x, y, width: w, height: h } : null
}

const optedOut = new Map<Element, Element[]>()
let observer: MutationObserver | null = null
let frame = 0
let written = ''

function writeMask(mask: string) {
  if (mask === written) return
  written = mask
  if (mask === 'none') document.documentElement.style.removeProperty(CRT_MASK_PROPERTY)
  else document.documentElement.style.setProperty(CRT_MASK_PROPERTY, mask)
}

function tick() {
  frame = requestAnimationFrame(tick)
  const vw = window.innerWidth
  const vh = window.innerHeight
  const rects: CrtRect[] = []
  for (const [el, clips] of optedOut) {
    const r = visibleRect(el, clips, vw, vh)
    if (r) rects.push(r)
  }
  writeMask(crtMask(rects, vw, vh))
}

/** Start or stop the loop to match the look and the opted-out elements. */
function refresh() {
  const run = optedOut.size > 0 && crtLayerShown()
  if (run && !frame) tick()
  if (!run) {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    writeMask('none')
  }
}

/**
 * Cut `el` out of vice's scanlines and flicker (it keeps the grain). Returns the function that
 * puts it back. Does nothing visible in any other look.
 */
export function optOutOfCrt(el: Element): () => void {
  optedOut.set(el, clippingAncestors(el))
  if (!observer) {
    observer = new MutationObserver(refresh)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-look', 'data-theme'] })
  }
  refresh()
  return () => {
    if (!optedOut.delete(el)) return
    if (optedOut.size === 0) {
      observer?.disconnect()
      observer = null
    }
    refresh()
  }
}

/** `optOutOfCrt` for the element in `ref`, while mounted and `enabled`. */
export function useCrtOptOut(ref: RefObject<Element | null>, enabled = true): void {
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    return optOutOfCrt(el)
  }, [ref, enabled])
}
