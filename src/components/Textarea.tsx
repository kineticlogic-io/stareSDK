import type { CSSProperties, Ref, TextareaHTMLAttributes } from 'react'

/**
 * Textarea — the multi-line text field: `Input`'s surface, border, radius, focus treatment and
 * subdued placeholder (it shares the `ui-input` class), for text that runs to several lines,
 * such as an assistant's instructions or a long description.
 *
 * `rows` sets the starting height (default 6); the user resizes it vertically. `mono` sets it in
 * the monospace face, for text whose line breaks and indentation matter. `error` turns the border
 * destructive. Every other `<textarea>` attribute passes through.
 */
export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Set the text in the monospace face. */
  mono?: boolean
  /** Applies the destructive border color. */
  error?: boolean
  /** React 19 ref-as-prop, forwarded to the `<textarea>`. */
  ref?: Ref<HTMLTextAreaElement>
}

export function Textarea({ mono = false, error = false, disabled = false, rows = 6, style, className, ref, ...rest }: TextareaProps) {
  const css: CSSProperties = {
    width: '100%',
    padding: 'var(--space-sm)',
    fontSize: mono ? 12 : 13,
    lineHeight: 1.5,
    fontFamily: mono ? 'var(--font-mono)' : 'var(--font-sans)',
    background: 'var(--surface-layer-2)',
    border: `1px solid ${error ? 'var(--color-destructive)' : 'var(--color-glass-border)'}`,
    borderRadius: 4,
    color: 'var(--color-text-primary)',
    opacity: disabled ? 0.4 : 1,
    cursor: disabled ? 'not-allowed' : undefined,
    resize: 'vertical',
    boxSizing: 'border-box',
    ...style,
  }
  return (
    <textarea
      ref={ref}
      rows={rows}
      disabled={disabled}
      className={className ? `ui-input ${className}` : 'ui-input'}
      style={css}
      {...rest}
    />
  )
}
