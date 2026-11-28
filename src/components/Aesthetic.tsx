import type { CSSProperties } from 'react'
import { useTheme } from '../theme/useTheme.js'
import { toFullwidth } from './Aesthetic.helpers.js'

/**
 * Aesthetic — text that goes ＦＵＬＬＷＩＤＴＨ in the `vice` look (#52).
 *
 * In `standard` and `vaporwave` it renders `children` as plain text (and no tagline), so it is
 * safe to leave in place whichever look is active. In `vice` it renders the text in fullwidth
 * Latin, with an optional `tagline` (e.g. katakana, `ヴェイパーウェイヴ`) after it.
 *
 * Accessibility: fullwidth letters can be read out one by one, so in `vice` the styled text and
 * the tagline are `aria-hidden` and the plain `children` are kept for screen readers in a
 * visually hidden span. Decoration only: never use it for a control's only label.
 */
export interface AestheticProps {
  /** The plain text. */
  children: string
  /** Shown after the text in `vice` only, as decoration (hidden from screen readers). */
  tagline?: string
  style?: CSSProperties
}

/** Screen-reader-only text (the standard clip pattern, as in Stepper). */
const SR_ONLY: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
}

export function Aesthetic({ children, tagline, style }: AestheticProps) {
  const { look } = useTheme()
  if (look !== 'vice') return <span style={style}>{children}</span>
  return (
    <span className="ui-aesthetic" style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.6em', ...style }}>
      <span style={SR_ONLY}>{children}</span>
      <span aria-hidden className="ui-aesthetic__text">{toFullwidth(children)}</span>
      {tagline && (
        <span
          aria-hidden
          className="ui-aesthetic__tagline"
          style={{ fontSize: '0.8em', color: 'var(--color-text-secondary)', letterSpacing: '0.2em' }}
        >
          {tagline}
        </span>
      )}
    </span>
  )
}
