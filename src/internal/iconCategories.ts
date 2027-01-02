/** Every icon list in the app shares one catalog, so they share which categories are open. */
const OPEN_ICON_CATEGORIES_KEY = 'map-symbol-icons.open'

/** The icon categories the user left open, or `null` when none was ever opened or closed here. */
export function readOpenIconCategories(): string[] | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(OPEN_ICON_CATEGORIES_KEY) ?? 'null')
    return Array.isArray(stored) ? stored.filter(c => typeof c === 'string') : null
  } catch {
    return null
  }
}

export function writeOpenIconCategories(categories: readonly string[]): void {
  try {
    localStorage.setItem(OPEN_ICON_CATEGORIES_KEY, JSON.stringify(categories))
  } catch {
    // Storage full or disabled: the categories stay as they are until the list closes.
  }
}
