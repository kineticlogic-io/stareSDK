/**
 * @module ThemeContext
 *
 * Owns the resolved chrome theme ('dark' | 'light') and paints it onto
 * `<html data-theme>` (Phase 89 Light Mode, plan 02, D-06/D-07/D-08), and the look
 * ('standard' | 'vaporwave' | 'vice', #52) onto `<html data-look>`.
 *
 * LOOKS (#52) are a second, independent setting with the same contract as the theme: `look`,
 * `setLook(next)` (paint only) and `commitLook(next)` (paint and persist to the `look`
 * localStorage key, validated against the exact three-value allowlist, falling back to
 * 'standard'). Nothing about `theme` changes: an app that never touches the look gets
 * `data-look="standard"`, which renders exactly as before.
 *
 * Consumer contract:
 * - `useTheme()` returns `{ theme, setTheme, commitTheme }`.
 * - `theme` is the currently PAINTED theme — always resolved, never null/undefined.
 * - `setTheme(next)` paints only (D-08 live preview) — it does NOT touch the localStorage
 *   mirror, so previewing a theme on the account page never drifts the mirror away from the
 *   last-saved value.
 * - `commitTheme(next)` paints AND writes the localStorage mirror — the one operation that
 *   actually persists a choice client-side. Elasticsearch (via `PUT /api/account`) remains the
 *   system of record; this mirror exists only so `index.html`'s pre-paint script (which cannot
 *   read ES) has something synchronous to read.
 *
 * Initialization is from the localStorage mirror, NOT from `AuthContext` — pre-auth surfaces
 * (the login page, the classification banner) must theme correctly and must not wait on
 * `/api/auth/me` to resolve (D-07). `AuthContext.tsx`'s `refresh()` is the one place that later
 * calls `commitTheme()` with the resolved account's `theme` field, covering both cold-start
 * hydration and the post-Save case.
 *
 * SECURITY (T-89-04): the mirror is untrusted input — it is validated against the exact
 * two-value allowlist `'dark' | 'light'` before it ever reaches `document.documentElement`, and
 * falls back to `'dark'` on anything else (missing, empty, or a hostile payload). Every
 * localStorage access is wrapped in try/catch (T-89-05 — Safari private mode throws).
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { LookName, ThemeName } from '../styles/chromeTheme.js'
import { themeFor } from '../styles/chromeTheme.js'
import { ThemeCtx } from './useTheme.js'

const STORAGE_KEY = 'theme'
const LOOK_STORAGE_KEY = 'look'

/** T-89-03/T-89-04: the ONE validation gate the mirror must pass through before it reaches the
 * DOM. Anything outside this exact two-value allowlist (null, '', 'system', 'LIGHT', a hostile
 * script payload) resolves to the 'dark' default — the raw string is never trusted. */
function isValidTheme(value: string | null): value is ThemeName {
  return value === 'dark' || value === 'light'
}

/** T-89-05: localStorage access can throw (Safari private mode, storage quota) — wrapped so a
 * throw never prevents the provider from mounting and painting the dark default. */
function readMirror(): ThemeName {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return isValidTheme(raw) ? raw : 'dark'
  } catch {
    return 'dark'
  }
}

function writeMirror(next: ThemeName): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Safari private mode / storage quota exceeded — the in-memory paint below still succeeds;
    // only cross-session persistence of the mirror is lost.
  }
}

/** The look's validation gate — same rules as `isValidTheme`: the stored string is untrusted, and
 * anything outside the exact three-value allowlist resolves to 'standard'. */
function isValidLook(value: string | null): value is LookName {
  return value === 'standard' || value === 'vaporwave' || value === 'vice'
}

function readLookMirror(): LookName {
  try {
    const raw = window.localStorage.getItem(LOOK_STORAGE_KEY)
    return isValidLook(raw) ? raw : 'standard'
  } catch {
    return 'standard'
  }
}

function writeLookMirror(next: LookName): void {
  try {
    window.localStorage.setItem(LOOK_STORAGE_KEY, next)
  } catch {
    // Same as writeMirror: the paint still succeeds, only persistence is lost.
  }
}

export interface ThemeContextValue {
  /** The currently PAINTED theme. */
  theme: ThemeName
  /** Live preview — paints, does not persist the localStorage mirror. */
  setTheme: (next: ThemeName) => void
  /** Paints AND writes the localStorage mirror. */
  commitTheme: (next: ThemeName) => void
  /** The currently PAINTED look (#52). 'standard' unless something chose another. */
  look: LookName
  /** Live preview — paints the look, does not persist it. */
  setLook: (next: LookName) => void
  /** Paints the look AND writes it to the `look` localStorage key. */
  commitLook: (next: LookName) => void
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>(() => readMirror())
  const [look, setLookState] = useState<LookName>(() => readLookMirror())

  // D-08: instant attribute swap on every state change — the CSS engine re-themes the ~1,137
  // existing var(--color-*) call sites for free the instant this attribute changes.
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    document.documentElement.dataset.look = look
  }, [look])

  // Keep the browser chrome's theme-color meta in sync with the active background so mobile
  // Safari/Chrome status-bar tinting matches the painted theme once React has mounted.
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', themeFor(theme, look).colorBgPrimary)
  }, [theme, look])

  const setTheme = useCallback((next: ThemeName) => {
    setThemeState(next)
  }, [])

  const commitTheme = useCallback((next: ThemeName) => {
    setThemeState(next)
    writeMirror(next)
  }, [])

  const setLook = useCallback((next: LookName) => {
    if (isValidLook(next)) setLookState(next)
  }, [])

  const commitLook = useCallback((next: LookName) => {
    if (!isValidLook(next)) return
    setLookState(next)
    writeLookMirror(next)
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, commitTheme, look, setLook, commitLook }),
    [theme, setTheme, commitTheme, look, setLook, commitLook]
  )

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>
}
