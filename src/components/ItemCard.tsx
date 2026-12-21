import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { TbStar, TbStarFilled } from 'react-icons/tb'
import { Avatar } from './Avatar.js'
import { Checkbox } from './Checkbox.js'
import { PersonChip } from './PersonChip.js'
import { CardBanner, ChipList, Isolated, cardKeyDownHandler, cardShellStyle, ellipsis } from '../internal/cardParts.js'

/**
 * ItemCard — the catalog item card: a glass card with
 * a header (type icon, title over a sub-caption, status/sharing badges, an actions slot), the
 * description clamped to three lines, and a footer (owner avatar and name on the left; tags and a
 * meta line such as "Updated 5m ago" on the right). Every value is a prop — the card never
 * formats a date, resolves an avatar or knows what kind of item it shows.
 *
 * Two layouts:
 * - `row` (default) — a full-width list row; a `thumbnailSrc` shows as a
 *   small preview at the leading edge.
 * - `tile` — a grid tile with the thumbnail across the top; without one, the type icon sits in a
 *   neutral placeholder area of the same size. The tile fills its grid cell (`height: 100%`) and
 *   clips its rounded corners with `overflow: clip`, never `hidden`: `hidden` makes the tile a
 *   scroll container, whose automatic minimum height is zero, so in a grid of `auto` rows inside a
 *   height-limited scroller every tile would be squeezed and cut off below its thumbnail.
 *
 * `banner` is a strip across the card's top edge, above everything else in both layouts
 * (above a tile's thumbnail; above a row's checkbox, thumbnail and body) — e.g. an
 * `ItemClassificationBar` for the item's classification. The card renders whatever it is given;
 * whether a banner shows is the caller's decision.
 *
 * `size` scales a tile: `md` (default) as above; `lg` a larger card for a grid of few
 * columns — a taller 3:2 thumbnail, a bigger placeholder icon, larger type and four lines of
 * description. A row ignores it.
 *
 * Interaction:
 * - `onClick` makes the whole card one control (`role="button"`, focusable, Enter/Space
 *   activate); `selected` marks it as the current item (`aria-current`) with the `--highlight-bg-strong` lift.
 * - Clicks and keys inside the `actions` slot (including anything it portals, such as a kebab
 *   menu's popover), the selection checkbox, the favorite star and the tag buttons never reach
 *   `onClick`.
 * - `selectable` adds a `Checkbox` in the corner (leading edge of a row; over the thumbnail's
 *   top-left corner of a tile), labelled `Select <title>` unless `selectLabel` says otherwise.
 * - `onFavoriteChange` adds a star toggle (`TbStar`/`TbStarFilled`, `aria-pressed`).
 * - `tags` show up to `maxTags` (default 4) then a "+N" badge; with `onTagClick` each tag is a
 *   button.
 * - `onOwnerClick` turns the owner into a `PersonChip` button ("Show <name>'s profile") whose
 *   clicks and keys never reach `onClick`; without it the owner is plain text.
 *
 * Hover and keyboard focus follow the shared tokens (accent border on hover, accent focus ring);
 * design tokens only, so it follows the dark and light themes.
 */
export type ItemCardLayout = 'row' | 'tile'
export type ItemCardSize = 'md' | 'lg'

export interface ItemCardOwner {
  name: string
  /** Resolved avatar URL; missing or failing falls back to `Avatar`'s initials. */
  avatarSrc?: string | null
}

export interface ItemCardProps {
  /** The item type's glyph (a react-icons/tb icon). */
  typeIcon: ReactNode
  /** The item type's name, used as the icon's tooltip and accessible label (e.g. "Layer"). */
  typeLabel?: string
  title: string
  /** The sub-caption under the title (e.g. "Vector layer · 1,204 features"). */
  subtitle?: ReactNode
  /** Clamped to three lines. */
  description?: ReactNode
  thumbnailSrc?: string | null
  thumbnailAlt?: string
  /** Status and sharing badges, shown beside the title (row) or under it (tile). */
  badges?: ReactNode
  owner?: ItemCardOwner
  /** Makes the owner a `PersonChip` button (e.g. open their profile); never triggers `onClick`. */
  onOwnerClick?: () => void
  tags?: string[]
  /** How many tags show before a "+N" badge (default 4). */
  maxTags?: number
  onTagClick?: (tag: string) => void
  /** Footer meta text, formatted by the caller (e.g. "Updated 5m ago"). */
  meta?: ReactNode
  /** Trailing header slot, e.g. a kebab menu. Its clicks never trigger `onClick`. */
  actions?: ReactNode
  onClick?: () => void
  /** Accessible name of the card when it is clickable (defaults to `title`). */
  ariaLabel?: string
  /** Marks the card as the current item. */
  selected?: boolean
  /** Show a selection checkbox in the corner. */
  selectable?: boolean
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
  /** Accessible name of the selection checkbox (defaults to `Select <title>`). */
  selectLabel?: string
  favorite?: boolean
  /** Shows the favorite star when provided. */
  onFavoriteChange?: (favorite: boolean) => void
  /** Accessible name of the star toggle (default "Favorite"); its state is `aria-pressed`. */
  favoriteLabel?: string
  layout?: ItemCardLayout
  /** A tile's scale (default `md`); a row ignores it. */
  size?: ItemCardSize
  /** A strip across the card's top edge in both layouts, e.g. an `ItemClassificationBar`. */
  banner?: ReactNode
  id?: string
  style?: CSSProperties
}

function Thumbnail({
  src,
  alt,
  typeIcon,
  style,
  iconSize,
}: {
  src?: string | null
  alt?: string
  typeIcon: ReactNode
  style: CSSProperties
  iconSize: number
}) {
  const resolved = src || null
  const [failed, setFailed] = useState(false)
  // A new src deserves a fresh attempt (same render-time reset as Avatar).
  const [tracked, setTracked] = useState(resolved)
  if (resolved !== tracked) {
    setTracked(resolved)
    setFailed(false)
  }
  const box: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
    boxSizing: 'border-box',
    background: 'var(--surface-layer-2)',
    ...style,
  }
  if (resolved && !failed) {
    return (
      <div className="ui-item-card__thumb" style={box}>
        <img
          src={resolved}
          alt={alt ?? ''}
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </div>
    )
  }
  return (
    <div className="ui-item-card__thumb ui-item-card__thumb--placeholder" aria-hidden style={box}>
      <span style={{ display: 'inline-flex', fontSize: iconSize, color: 'var(--text-muted)' }}>{typeIcon}</span>
    </div>
  )
}

/** The card's props with their defaults applied, plus the layout flags every part reads. */
interface Card extends ItemCardProps {
  tags: string[]
  maxTags: number
  tile: boolean
  large: boolean
}

const tileCheckboxStyle: CSSProperties = {
  position: 'absolute',
  top: 'var(--space-sm)',
  left: 'var(--space-sm)',
  padding: 4,
  borderRadius: 'var(--radius-sm)',
  background: 'var(--color-bg-secondary)',
  border: '1px solid var(--color-glass-border)',
  zIndex: 1,
}

function SelectBox({ card }: { card: Card }) {
  if (!card.selectable) return null
  return (
    <Isolated style={card.tile ? tileCheckboxStyle : { alignSelf: 'flex-start', marginTop: 4 }}>
      <Checkbox
        checked={card.checked ?? false}
        onChange={(next) => card.onCheckedChange?.(next)}
        ariaLabel={card.selectLabel ?? `Select ${card.title}`}
      />
    </Isolated>
  )
}

function FavoriteStar({ card }: { card: Card }) {
  const { onFavoriteChange, favorite = false, favoriteLabel = 'Favorite' } = card
  if (!onFavoriteChange) return null
  return (
    <Isolated>
      <button
        type="button"
        className="ui-item-card__icon-button"
        aria-label={favoriteLabel}
        aria-pressed={favorite}
        title={favoriteLabel}
        onClick={() => onFavoriteChange(!favorite)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 24,
          height: 24,
          padding: 0,
          border: 'none',
          borderRadius: 'var(--radius-sm)',
          background: 'transparent',
          fontSize: 16,
          color: favorite ? 'var(--status-warning)' : 'var(--color-text-secondary)',
          cursor: 'pointer',
        }}
      >
        {favorite ? <TbStarFilled aria-hidden /> : <TbStar aria-hidden />}
      </button>
    </Isolated>
  )
}

function BadgeRow({ card }: { card: Card }) {
  if (card.badges == null) return null
  return <span style={{ display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: 4, flexShrink: 0 }}>{card.badges}</span>
}

function CardHeader({ card }: { card: Card }) {
  const { typeLabel, typeIcon, title, subtitle, large, tile, actions } = card
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-xs)' }}>
      <span
        role={typeLabel ? 'img' : undefined}
        aria-label={typeLabel}
        aria-hidden={typeLabel ? undefined : true}
        title={typeLabel}
        style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0, fontSize: large ? 20 : 18, color: 'var(--color-text-secondary)', marginTop: 1 }}
      >
        {typeIcon}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          className="ui-item-card__title"
          title={title}
          style={{ ...ellipsis, fontFamily: 'var(--font-sans)', fontSize: large ? 16 : 14, fontWeight: 700, color: 'var(--color-text-primary)' }}
        >
          {title}
        </div>
        {subtitle != null && (
          <div style={{ ...ellipsis, fontSize: large ? 13 : 12, color: 'var(--color-text-secondary)' }}>{subtitle}</div>
        )}
      </div>
      {!tile && <BadgeRow card={card} />}
      <FavoriteStar card={card} />
      {actions != null && <Isolated>{actions}</Isolated>}
    </div>
  )
}

function Description({ card }: { card: Card }) {
  if (card.description == null) return null
  return (
    <div
      className="ui-item-card__description"
      style={{
        fontFamily: 'var(--font-sans)',
        fontSize: card.large ? 13 : 12,
        lineHeight: 1.4,
        color: 'var(--color-text-secondary)',
        overflow: 'hidden',
        display: '-webkit-box',
        WebkitLineClamp: card.large ? 4 : 3,
        WebkitBoxOrient: 'vertical',
      }}
    >
      {card.description}
    </div>
  )
}

function Owner({ owner, onOwnerClick }: { owner: ItemCardOwner; onOwnerClick?: () => void }) {
  if (onOwnerClick) {
    return (
      <Isolated className="ui-item-card__owner" style={{ flexShrink: 1, minWidth: 0 }}>
        <PersonChip
          name={owner.name}
          avatarSrc={owner.avatarSrc}
          size="md"
          onClick={onOwnerClick}
          style={{ fontFamily: 'var(--font-sans)', fontSize: 12, color: 'var(--color-text-primary)' }}
        />
      </Isolated>
    )
  }
  return (
    <span className="ui-item-card__owner" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
      <Avatar size={18} src={owner.avatarSrc} username={owner.name} alt={owner.name} />
      <span style={{ ...ellipsis, fontFamily: 'var(--font-sans)', fontSize: 12, color: 'var(--color-text-primary)' }}>{owner.name}</span>
    </span>
  )
}

/** Owner on the left; tags and the meta line on the right (a tile puts the tags above). */
function CardFooter({ card }: { card: Card }) {
  const { owner, onOwnerClick, tags, maxTags, onTagClick, meta, tile } = card
  const hasTags = tags.length > 0 && maxTags > 0
  if (!owner && !hasTags && meta == null) return null
  const ownerBlock = owner ? <Owner owner={owner} onOwnerClick={onOwnerClick} /> : <span />
  const tagList = hasTags && (
    <ChipList chips={tags} max={maxTags} onChipClick={onTagClick} listClassName="ui-item-card__tags" chipClassName="ui-item-card__tag" />
  )
  const metaBlock = meta != null && (
    <span
      className="ui-item-card__meta"
      style={{ ...ellipsis, display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--color-text-secondary)' }}
    >
      {meta}
    </span>
  )
  if (tile) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)', marginTop: 'auto' }}>
        {tagList}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-sm)', minWidth: 0 }}>
          {ownerBlock}
          {metaBlock}
        </div>
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-sm)', marginTop: 'auto' }}>
      {ownerBlock}
      <span style={{ display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 'var(--space-sm)', minWidth: 0 }}>
        {tagList}
        {metaBlock}
      </span>
    </div>
  )
}

function CardBody({ card }: { card: Card }) {
  const { large, tile } = card
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: large ? 'var(--space-sm)' : 'var(--space-xs)',
        flex: 1,
        minWidth: 0,
        padding: large ? 'var(--space-md) var(--space-lg) var(--space-lg)' : tile ? 'var(--space-md)' : 0,
      }}
    >
      <CardHeader card={card} />
      {tile && <BadgeRow card={card} />}
      <Description card={card} />
      <CardFooter card={card} />
    </div>
  )
}

/** A tile: the thumbnail (or placeholder) across the top, the checkbox over its corner. */
function TileContent({ card }: { card: Card }) {
  return (
    <>
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <SelectBox card={card} />
        <Thumbnail
          src={card.thumbnailSrc}
          alt={card.thumbnailAlt}
          typeIcon={card.typeIcon}
          iconSize={card.large ? 56 : 36}
          style={{ width: '100%', aspectRatio: card.large ? '3 / 2' : '16 / 9', borderBottom: '1px solid var(--color-glass-border)' }}
        />
      </div>
      <CardBody card={card} />
    </>
  )
}

/** A row: the checkbox and a small thumbnail at the leading edge, then the body. */
function RowContent({ card }: { card: Card }) {
  return (
    <>
      <SelectBox card={card} />
      {card.thumbnailSrc && (
        <Thumbnail
          src={card.thumbnailSrc}
          alt={card.thumbnailAlt}
          typeIcon={card.typeIcon}
          iconSize={24}
          style={{ width: 96, height: 64, borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-glass-border)' }}
        />
      )}
      <CardBody card={card} />
    </>
  )
}

export function ItemCard(props: ItemCardProps) {
  const { onClick, ariaLabel, title, selected = false, layout = 'row', size = 'md', banner, id, style } = props
  const tile = layout === 'tile'
  const card: Card = { ...props, tags: props.tags ?? [], maxTags: props.maxTags ?? 4, tile, large: tile && size === 'lg' }
  const interactive = onClick != null

  const className = [
    'ui-item-card',
    `ui-item-card--${layout}`,
    card.large ? 'ui-item-card--lg' : '',
    interactive ? 'ui-item-card--interactive' : '',
    selected ? 'ui-item-card--selected' : '',
  ].filter(Boolean).join(' ')

  return (
    <div
      id={id}
      className={className}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? (ariaLabel ?? title) : undefined}
      aria-current={selected ? 'true' : undefined}
      data-layout={layout}
      onClick={onClick}
      onKeyDown={cardKeyDownHandler(onClick)}
      style={{ ...cardShellStyle({ tile, column: tile || banner != null, selected, interactive }), ...style }}
    >
      <CardBanner banner={banner} tile={tile} className="ui-item-card__banner" />
      {tile ? (
        <TileContent card={card} />
      ) : banner != null ? (
        <div style={{ display: 'flex', flexDirection: 'row', gap: 'var(--space-sm)', minWidth: 0 }}>
          <RowContent card={card} />
        </div>
      ) : (
        <RowContent card={card} />
      )}
    </div>
  )
}
