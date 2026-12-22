/**
 * MapSymbolFavorites — a button that opens the user's saved symbols in a grid. Picking one hands
 * its layers to the caller and closes the grid. The app stores the favorites; `MapSymbolEditor`'s
 * star saves and removes them.
 */
import { useRef, useState } from 'react'
import { TbStar } from 'react-icons/tb'
import { Button } from './Button.js'
import { sameMapSymbol, type MapSymbolFavorite, type MapSymbolIcon, type MapSymbolLayer } from './MapSymbol.helpers.js'
import { MapSymbolPreview } from './MapSymbolPreview.js'
import { Popover } from './Popover.js'

export interface MapSymbolFavoritesProps {
  favorites: readonly MapSymbolFavorite[]
  icons: readonly MapSymbolIcon[]
  /** The layer style's colour, for the layers that take it. */
  color: string
  /** The symbol in use, marked in the grid when it is a favorite. */
  current?: readonly MapSymbolLayer[]
  onPick: (layers: MapSymbolLayer[]) => void
  loading?: boolean
  /** Shown in place of the grid when the favorites could not be read. */
  error?: string
}

const noteStyle = { padding: 'var(--space-sm)', fontSize: 12, color: 'var(--color-text-secondary)' } as const

export function MapSymbolFavorites({ favorites, icons, color, current, onPick, loading = false, error }: MapSymbolFavoritesProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const note = error ?? (loading ? 'Loading favorites…' : favorites.length === 0 ? 'No favorites yet. The star in the symbol editor saves one.' : null)
  return (
    <>
      <Button ref={ref} size="sm" variant="secondary" fullWidth icon={<TbStar />} active={open} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(o => !o)}>Favorites</Button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref} ariaLabel="Favorite symbols" minWidth={232} maxWidth={232} maxHeight={320} estimatedHeight={200}>
        {note
          ? <div role={error ? 'alert' : 'status'} style={{ ...noteStyle, color: error ? 'var(--color-destructive)' : noteStyle.color }}>{note}</div>
          : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, padding: 'var(--space-sm)' }}>
              {favorites.map((f, i) => {
                const inUse = !!current && sameMapSymbol(f.layers, current)
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={inUse}
                    aria-label={`Favorite ${i + 1}`}
                    onClick={() => { onPick(f.layers); setOpen(false) }}
                    style={{ display: 'grid', placeItems: 'center', padding: 4, border: 'none', borderRadius: 4, cursor: 'pointer', background: inUse ? 'var(--highlight-bg-strong)' : 'none' }}
                  >
                    <MapSymbolPreview layers={f.layers} icons={icons} color={color} size={42} />
                  </button>
                )
              })}
            </div>
          )}
      </Popover>
    </>
  )
}
