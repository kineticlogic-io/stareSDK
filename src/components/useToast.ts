/**
 * useToast — the `ui/Toast` consumer hook, split from `Toast.tsx` to satisfy
 * `react-refresh/only-export-components` (a component module may only export components). The
 * `createContext(...)` call and the `useToast()` hook live here; `ToastProvider` and all
 * presentational Toast/Confirm UI stay in `Toast.tsx`, which imports `ToastCtx` back to wire its
 * `<ToastCtx.Provider>`, the same value/type split as `src/context/*.tsx`. `ToastContextValue`
 * lives here, since nothing outside this pair imports it.
 *
 * `useToast()`'s contract is unchanged: throws if called outside a `<ToastProvider>`.
 */
import { createContext, useContext, useMemo } from 'react'
import type { ToastOptions, ConfirmOptions } from './Toast.js'
import { useHostDocument } from '../internal/hostDocument.js'

interface ToastContextValue {
  /** Raise a toast. Returns the toast id (existing id if `dedupeKey` matched). */
  toast: (options: ToastOptions) => string
  /** Dismiss a toast by id (no-op if already gone). */
  dismiss: (id: string) => void
  /**
   * Raise a app-styled confirm dialog (via `ui/Modal`) in place of native
   * `window.confirm()`. Resolves `true` on Confirm, `false` on Cancel, Esc,
   * or backdrop click. Only one confirm dialog is shown at a time — a second
   * concurrent call queues behind the first (FIFO) rather than stacking
   * overlapping modals. The dialog opens in the caller's document, so a confirm asked from a
   * popped-out `WindowLayout` window appears in that window.
   */
  confirm: (message: string, options?: ConfirmOptions) => Promise<boolean>
}

/** What the provider holds: `confirm` also takes the document its dialog opens in. */
interface ToastProviderValue extends Omit<ToastContextValue, 'confirm'> {
  confirm: (message: string, options: ConfirmOptions | undefined, doc: Document) => Promise<boolean>
}

export const ToastCtx = createContext<ToastProviderValue | null>(null)

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastCtx)
  if (!ctx) throw new Error('useToast must be used within a ToastProvider')
  const doc = useHostDocument()
  return useMemo(() => ({ ...ctx, confirm: (message, options) => ctx.confirm(message, options, doc) }), [ctx, doc])
}
