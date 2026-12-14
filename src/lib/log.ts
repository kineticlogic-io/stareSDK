/**
 * The one logger: warnings and errors in development builds, silent in production. stareSDK is
 * compiled by `tsc` and bundled by the app, so `import.meta.env` is whatever the app's bundler
 * provides; without one, logging stays on.
 */
const enabled = (import.meta as { env?: { PROD?: boolean } }).env?.PROD !== true

export const log = {
  warn: (...args: unknown[]): void => {
    // eslint-disable-next-line no-console -- the one console sink
    if (enabled) console.warn(...args)
  },
  error: (...args: unknown[]): void => {
    // eslint-disable-next-line no-console -- the one console sink
    if (enabled) console.error(...args)
  },
}

/** A `.catch` handler for a failure that loses nothing: `reason` says why, for the reader. */
export const ignoreError = (reason: string) => (): void => { void reason }
