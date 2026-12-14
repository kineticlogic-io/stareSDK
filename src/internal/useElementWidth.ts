import { useEffect, useRef, useState, type RefObject } from 'react'

/**
 * The rendered width of an element, in whole pixels, kept current with a ResizeObserver. Until the
 * element has a width (or where ResizeObserver is missing) it is `fallback`. Pass `remountKey`
 * when the element mounts conditionally, so the observer attaches when it appears.
 */
export function useElementWidth<E extends Element>(fallback: number, remountKey?: unknown): [RefObject<E | null>, number] {
  const ref = useRef<E>(null)
  const [width, setWidth] = useState(fallback)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.floor(entry.contentRect.width)
      if (w > 0) setWidth(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [remountKey])
  return [ref, width]
}
