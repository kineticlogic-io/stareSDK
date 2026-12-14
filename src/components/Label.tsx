import type { CSSProperties, LabelHTMLAttributes } from 'react'

/**
 * Canonical field label.
 *
 * Default recipe = 11px/600/uppercase/0.08em/marginBottom 4, the same as a table header.
 * `size="sm"` is the HUD-compact recipe (10px/marginBottom 2). A dense HUD row caption that is
 * not a form-field label keeps its own style.
 *
 * This is a plain block-level element — icon layout (the wiki field-label group's inline
 * icon composition) stays with the caller, not baked into this primitive.
 */

export type LabelSize = 'md' | 'sm'

interface SizeRecipe {
  fontSize: number
  marginBottom: number
}

const SIZE: Record<LabelSize, SizeRecipe> = {
  md: { fontSize: 11, marginBottom: 4 },
  sm: { fontSize: 10, marginBottom: 2 },
}

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  size?: LabelSize
}

export function Label({ size = 'md', style, children, ...rest }: LabelProps) {
  const s = SIZE[size]
  const css: CSSProperties = {
    display: 'block',
    fontSize: s.fontSize,
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    color: 'var(--color-text-secondary)',
    marginBottom: s.marginBottom,
    ...style,
  }
  return (
    <label style={css} {...rest}>
      {children}
    </label>
  )
}
