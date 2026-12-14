import type { Ref } from 'react'

/**
 * Hands `el` to a caller's ref, function or object. At module level, so writing `.current` is not
 * mutating a component prop.
 */
export function assignRef<T>(ref: Ref<T> | undefined, el: T | null): void {
  if (typeof ref === 'function') ref(el)
  else if (ref && typeof ref === 'object') ref.current = el
}
