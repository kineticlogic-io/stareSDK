import type { CSSProperties, InputHTMLAttributes, Ref } from 'react'

/**
 * Canonical text input. The default size is 36px high with 13px text; `size="lg"` is the larger
 * recipe for dialogs. A dense HUD panel may keep its own monospace 28px/11px recipe instead.
 */

export type InputSize = 'md' | 'lg'

interface SizeRecipe {
  height: number
  fontSize: number
  padding: string
}

const SIZE: Record<InputSize, SizeRecipe> = {
  md: { height: 36, fontSize: 13, padding: '0 var(--space-sm)' },
  lg: { height: 44, fontSize: 14, padding: 'var(--space-sm) var(--space-md)' },
}

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  size?: InputSize
  /** Applies the destructive border color. Additive — no current call site uses this. */
  error?: boolean
  /** React 19 ref-as-prop (no forwardRef needed). Additive — needed by call sites that
   *  autofocus the input on mount (e.g. `CreateUserModal`'s email field). */
  ref?: Ref<HTMLInputElement>
}

export function Input({ size = 'md', error = false, disabled = false, style, className, ref, ...rest }: InputProps) {
  const s = SIZE[size]
  const css: CSSProperties = {
    height: s.height,
    fontSize: s.fontSize,
    padding: s.padding,
    background: 'var(--surface-layer-2)',
    border: `1px solid ${error ? 'var(--color-destructive)' : 'var(--color-glass-border)'}`,
    borderRadius: 4,
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-sans)',
    opacity: disabled ? 0.4 : 1,
    cursor: disabled ? 'not-allowed' : undefined,
    boxSizing: 'border-box',
    ...style,
  }
  return (
    <input
      ref={ref}
      disabled={disabled}
      className={className ? `ui-input ${className}` : 'ui-input'}
      style={css}
      {...rest}
    />
  )
}
