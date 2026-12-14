import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * PageHeader — the page's top bar: glass background, bottom border,
 * `--page-header-height` tall, a three-column grid (`minmax(0, 1fr) auto minmax(0, 1fr)`) whose
 * centre track stays centred against the full header width, and the uppercase accent title.
 *
 * The bar renders in place (put it first in a full-height column), or into `portalTarget`. The
 * home button, clock badges, assistant button and user chip are slots, so an app shows only what
 * it has. Pass nothing you do not have: an empty slot renders nothing.
 *
 * Sets `document.title` to `<title> — <appName>` (or `appName` alone), so the browser tab and the
 * header can never disagree. One `PageHeader` per page.
 */
export interface PageHeaderProps {
  /** Page or app title; rendered uppercase in the accent colour and truncated before anything else. */
  title?: string
  /** App name used in `document.title`. */
  appName?: string
  /** Before the title (e.g. a home button). */
  leading?: ReactNode
  /** After the title, left-aligned (status badges, a site code). */
  children?: ReactNode
  /** Centre track (e.g. clock badges). */
  center?: ReactNode
  /** Right-aligned controls (e.g. an assistant button and user chip). Never truncated. */
  actions?: ReactNode
  /**
   * Render the bar into this element instead of in place — for an app shell that keeps the
   * header full width while page content narrows beside docked panels. The header's footprint is
   * still reserved in place by an empty spacer. `null` means the target is not mounted yet: only
   * the spacer renders. Omit it to render the bar in place.
   */
  portalTarget?: HTMLElement | null
}

export function PageHeader({ title, appName, leading, children, center, actions, portalTarget }: PageHeaderProps) {
  useEffect(() => {
    const parts = [title, appName].filter(Boolean)
    if (parts.length > 0) document.title = parts.join(' — ')
  }, [title, appName])

  const bar = (
    <header
      className="ui-page-header"
      style={{
        flexShrink: 0,
        width: '100%',
        height: 'var(--page-header-height, 48px)',
        marginTop: 'var(--banner-height, 0px)',
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
        alignItems: 'center',
        columnGap: 'var(--space-md)',
        padding: '0 var(--space-lg)',
        background: 'var(--look-header-bg, var(--color-glass-bg))',
        borderBottom: '1px solid var(--color-glass-border)',
        fontFamily: 'var(--font-sans)',
        boxSizing: 'border-box',
        pointerEvents: 'auto',
      }}
    >
      <div style={{ justifySelf: 'start', minWidth: 0, display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
        {leading}
        {title && (
          <span
            className="ui-page-header__title"
            style={{
              fontFamily: 'var(--look-display-font, var(--font-sans))',
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: 'var(--color-accent)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              minWidth: 0,
            }}
          >
            {title}
          </span>
        )}
        {children && <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>{children}</div>}
      </div>
      <div style={{ justifySelf: 'center' }}>{center}</div>
      <div style={{ justifySelf: 'end', minWidth: 0, display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
        {actions}
      </div>
    </header>
  )

  if (portalTarget === undefined) return bar

  return (
    <>
      {/* In-flow spacer: reserves the header's footprint in the page. */}
      <div
        style={{
          flexShrink: 0,
          marginTop: 'var(--banner-height, 0px)',
          height: 'var(--page-header-height, 48px)',
        }}
      />
      {portalTarget && createPortal(bar, portalTarget)}
    </>
  )
}
