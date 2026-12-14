import type { BadgeColor } from './Badge.js'
import { DARK_THEME, LIGHT_THEME } from '../styles/chromeTheme.js'

/**
 * Sibling pure-values module for Badge.tsx's BADGE_BG: the react-refresh "only export components"
 * lint rule flags any non-component value export from a file that also exports a component.
 *
 * These stay DELIBERATE hardcoded hex literals, not an oversight to swap to a CSS custom property
 * (ADR 0001). `contrastText()` in Badge.tsx does `parseInt(hex.slice(...), 16)` per channel to
 * compute WCAG relative luminance — a CSS custom property reference string cannot be parseInt'd,
 * so referencing a token here instead of a literal would silently break every Badge's text color
 * (parses as NaN, contrastText degenerates to a single fixed branch).
 *
 * Per-theme, because `Badge.tsx`'s `outline` variant renders `BADGE_BG[theme][color]` directly
 * as the label's TEXT color against the page background (`color: outline ? bg : ...`) — so every
 * value must independently clear WCAG AA as *text* in its own theme, not just work as a
 * self-contained filled chip. Several dark-tuned values (e.g. `success` `#1DB954`) fail outright
 * on a light page.
 *
 * Values come from `chromeTheme.ts`'s `badgeBg` group (the single TS source of truth) rather than
 * being retyped here, so the two cannot drift — `Badge.test.tsx` asserts each value against its
 * named token's hex, so a token rename that isn't mirrored there fails CI.
 */
export const BADGE_BG: Record<'dark' | 'light', Record<BadgeColor, string>> = {
  dark: DARK_THEME.badgeBg,
  light: LIGHT_THEME.badgeBg,
}
