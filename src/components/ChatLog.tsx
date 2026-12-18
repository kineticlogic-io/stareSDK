import { Fragment, useLayoutEffect, useRef } from 'react'
import type { CSSProperties, KeyboardEvent, ReactNode, Ref, UIEvent } from 'react'
import { TbBellRinging, TbMapPin, TbSend } from 'react-icons/tb'
import { Button } from './Button.js'
import { EmptyState } from './EmptyState.js'
import { Textarea } from './Textarea.js'

/**
 * ChatLog: a shared, append-only message log, IRC style. Each line is a UTC time, the author's
 * `<CALLSIGN>` in their chosen colour (their name on hover) and the text; notification and event
 * lines are set apart in italics. Places in a line (coordinates the app found in the text) render
 * as chips with a pin, and clicking one calls `onPlace`.
 *
 * With `composer`, a message box sits under the log: Enter sends, Shift+Enter breaks the line.
 * Without it the log is read-only and `readOnlyNote` takes its place. Scrolling to the top asks
 * for older lines with `onLoadOlder`; the log stays pinned to the newest line while the reader is
 * at the bottom, and keeps its place when older lines arrive above.
 */

/** The author colours a participant can pick: theme-aware tokens (`--chat-<color>`). */
export type ChatLogColor = 'amber' | 'green' | 'blue' | 'purple' | 'red' | 'orange' | 'cyan' | 'pink'

export const CHAT_LOG_COLORS: readonly ChatLogColor[] = ['amber', 'green', 'blue', 'purple', 'red', 'orange', 'cyan', 'pink']

/** A place in a line's text: offsets in UTF-16 code units, as JavaScript strings count them. */
export interface ChatLogPlace {
  offset: number
  length: number
}

export interface ChatLogAuthor {
  callsign: string
  color: ChatLogColor
  /** The person behind the callsign, shown on hover. */
  name?: string
}

export interface ChatLogEntry {
  id: string
  /** ISO 8601 time the line was written. */
  time: string
  /** `message` is a person's line; `notification` an alert; `event` a log event such as a join. */
  kind: 'message' | 'notification' | 'event'
  text: string
  /** Required for `message` lines. */
  author?: ChatLogAuthor
  places?: ChatLogPlace[]
}

export interface ChatLogComposer {
  callsign: string
  color: ChatLogColor
  value: string
  onChange: (value: string) => void
  onSend: () => void
  sending?: boolean
  /** Why the last send failed, shown under the box. */
  error?: string
  placeholder?: string
  maxLength?: number
  /** Buttons beside Send, such as one that adds a map point to the message. */
  actions?: ReactNode
}

export interface ChatLogProps {
  entries: ChatLogEntry[]
  status: 'loading' | 'error' | 'ready'
  errorText?: string
  emptyText?: string
  onPlace?: (entry: ChatLogEntry, place: ChatLogPlace) => void
  /** The chip's hover title. */
  placeTitle?: string
  composer?: ChatLogComposer
  /** The message box, so the app can insert text at the cursor. */
  composerRef?: Ref<HTMLTextAreaElement>
  /** Shown in place of the composer when there is none. */
  readOnlyNote?: string
  hasOlder?: boolean
  loadingOlder?: boolean
  onLoadOlder?: () => void
}

const LOAD_OLDER_PX = 48
const STICK_PX = 24

const rootStyle: CSSProperties = { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }
const scrollStyle: CSSProperties = { flex: 1, minHeight: 0, overflowY: 'auto', padding: 'var(--space-xs) 0' }
const lineStyle: CSSProperties = { display: 'flex', gap: 'var(--space-sm)', padding: '3px var(--space-md)', fontSize: 13, lineHeight: '20px', wordBreak: 'break-word' }
const asideStyle: CSSProperties = { ...lineStyle, fontSize: 12, fontStyle: 'italic', color: 'var(--color-text-secondary)' }
const timeStyle: CSSProperties = { fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--color-text-secondary)', flexShrink: 0, fontStyle: 'normal' }
const dayStyle: CSSProperties = { display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', padding: 'var(--space-xs) var(--space-md)', fontSize: 11, color: 'var(--text-muted)' }
const ruleStyle: CSSProperties = { flex: 1, height: 1, background: 'var(--color-glass-border)' }
const noteStyle: CSSProperties = { borderTop: '1px solid var(--color-glass-border)', padding: 'var(--space-sm) var(--space-md)', fontSize: 12, color: 'var(--color-text-secondary)' }
const chipStyle: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 3, padding: '0 5px', margin: '0 1px',
  borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-glass-border)',
  background: 'var(--color-bg-primary)', fontFamily: 'var(--font-mono)', fontSize: 12,
  fontStyle: 'normal', color: 'var(--color-text-primary)', cursor: 'pointer', verticalAlign: 'baseline', lineHeight: '18px',
}

function colorVar(color: ChatLogColor): string {
  return `var(--chat-${color})`
}

function callsignStyle(color: ChatLogColor): CSSProperties {
  return { fontFamily: 'var(--font-mono)', fontWeight: 700, color: colorVar(color) }
}

function utcTime(iso: string): string {
  return `${new Date(iso).toISOString().slice(11, 19)}Z`
}

function utcDay(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** The line's text cut into plain runs and places, in order; overlapping or out-of-range places are skipped. */
type TextRun = { at: number; text: string }

function splitText(text: string, places: ChatLogPlace[]): Array<TextRun | ChatLogPlace> {
  const parts: Array<TextRun | ChatLogPlace> = []
  let at = 0
  for (const place of [...places].sort((a, b) => a.offset - b.offset)) {
    const end = place.offset + place.length
    if (place.offset < at || place.length <= 0 || end > text.length) continue
    if (place.offset > at) parts.push({ at, text: text.slice(at, place.offset) })
    parts.push(place)
    at = end
  }
  if (at < text.length) parts.push({ at, text: text.slice(at) })
  return parts
}

interface LineProps {
  entry: ChatLogEntry
  onPlace?: ChatLogProps['onPlace']
  placeTitle: string
}

function LineText({ entry, onPlace, placeTitle }: LineProps) {
  return (
    <>
      {splitText(entry.text, entry.places ?? []).map(part =>
        'text' in part
          ? <Fragment key={`t${part.at}`}>{part.text}</Fragment>
          : (
            <button
              key={`p${part.offset}`}
              type="button"
              className="ui-chat-place"
              style={chipStyle}
              title={placeTitle}
              onClick={() => onPlace?.(entry, part)}
            >
              <TbMapPin size={12} color="var(--color-accent)" aria-hidden />
              {entry.text.slice(part.offset, part.offset + part.length)}
            </button>
          ))}
    </>
  )
}

function Line(props: LineProps) {
  const { entry } = props
  const time = <span style={timeStyle}>[{utcTime(entry.time)}]</span>
  if (entry.kind !== 'message' || !entry.author) {
    const notification = entry.kind === 'notification'
    return (
      <div role="listitem" data-kind={entry.kind} style={notification ? { ...asideStyle, color: 'var(--status-warning)' } : asideStyle}>
        {time}
        <span>
          {notification && <TbBellRinging size={12} aria-label="Notification" style={{ display: 'inline', verticalAlign: -2, marginRight: 4 }} />}
          <LineText {...props} />
        </span>
      </div>
    )
  }
  return (
    <div role="listitem" data-kind="message" style={lineStyle}>
      {time}
      <span style={{ color: 'var(--color-text-primary)', whiteSpace: 'pre-wrap' }}>
        <span title={entry.author.name} style={callsignStyle(entry.author.color)}>&lt;{entry.author.callsign}&gt;</span>{' '}
        <LineText {...props} />
      </span>
    </div>
  )
}

function DayRule({ iso }: { iso: string }) {
  return (
    <div role="separator" style={dayStyle}>
      <span style={ruleStyle} />{utcDay(iso)}<span style={ruleStyle} />
    </div>
  )
}

/** Keeps the reader at the newest line while they are there, and in place when older lines arrive above. */
function useLogScroll(entries: ChatLogEntry[], onTop: (() => void) | undefined) {
  const ref = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  const before = useRef<{ firstId?: string; height: number }>({ height: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const firstId = entries[0]?.id
    const prepended = before.current.firstId !== undefined && firstId !== before.current.firstId && !pinned.current
    if (prepended) el.scrollTop += el.scrollHeight - before.current.height
    else if (pinned.current) el.scrollTop = el.scrollHeight
    before.current = { firstId, height: el.scrollHeight }
  }, [entries])
  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight <= STICK_PX
    before.current = { ...before.current, height: el.scrollHeight }
    if (el.scrollTop <= LOAD_OLDER_PX) onTop?.()
  }
  return { ref, onScroll }
}

function Composer({ composer, inputRef }: { composer: ChatLogComposer; inputRef?: Ref<HTMLTextAreaElement> }) {
  const empty = composer.value.trim() === ''
  const send = () => {
    if (!empty && !composer.sending) composer.onSend()
  }
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
    e.preventDefault()
    send()
  }
  return (
    <div style={{ borderTop: '1px solid var(--color-glass-border)', padding: 'var(--space-sm) var(--space-md)', display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
      <div style={{ display: 'flex', gap: 'var(--space-xs)', alignItems: 'center' }}>
        <span style={{ ...callsignStyle(composer.color), fontSize: 12, flexShrink: 0 }}>&lt;{composer.callsign}&gt;</span>
        <Textarea
          ref={inputRef}
          rows={1}
          aria-label="Message"
          value={composer.value}
          placeholder={composer.placeholder ?? 'Message the log'}
          maxLength={composer.maxLength}
          error={Boolean(composer.error)}
          onChange={e => composer.onChange(e.target.value)}
          onKeyDown={onKeyDown}
          style={{ resize: 'none', minHeight: 34, maxHeight: 120 }}
        />
        {composer.actions}
        <Button size="xs" variant="primary" icon={<TbSend />} aria-label="Send" title="Send" disabled={empty || composer.sending} onClick={send} />
      </div>
      {composer.error && <div role="alert" style={{ fontSize: 12, color: 'var(--color-destructive)' }}>{composer.error}</div>}
    </div>
  )
}

function Lines({ props }: { props: ChatLogProps }) {
  const placeTitle = props.placeTitle ?? 'Show on the map'
  return (
    <div role="list">
      {props.entries.map((entry, i) => {
        const prev = props.entries[i - 1]
        const newDay = !prev || utcDay(prev.time) !== utcDay(entry.time)
        return (
          <Fragment key={entry.id}>
            {newDay && <DayRule iso={entry.time} />}
            <Line entry={entry} onPlace={props.onPlace} placeTitle={placeTitle} />
          </Fragment>
        )
      })}
    </div>
  )
}

function Body({ props }: { props: ChatLogProps }) {
  if (props.status === 'loading') return <EmptyState size="sm" title="Loading the log" />
  if (props.status === 'error') return <EmptyState size="sm" title={props.errorText ?? 'The log could not be loaded.'} />
  if (props.entries.length === 0) return <EmptyState size="sm" title={props.emptyText ?? 'No messages yet'} />
  return (
    <>
      {props.loadingOlder && <div style={{ ...dayStyle, justifyContent: 'center' }}>Loading older messages</div>}
      <Lines props={props} />
    </>
  )
}

export function ChatLog(props: ChatLogProps) {
  const { hasOlder, loadingOlder, onLoadOlder } = props
  const { ref, onScroll } = useLogScroll(props.entries, hasOlder && !loadingOlder ? onLoadOlder : undefined)
  return (
    <div style={rootStyle}>
      <div ref={ref} style={scrollStyle} onScroll={onScroll} aria-live="polite">
        <Body props={props} />
      </div>
      {props.composer
        ? <Composer composer={props.composer} inputRef={props.composerRef} />
        : props.readOnlyNote && <div style={noteStyle}>{props.readOnlyNote}</div>}
    </div>
  )
}

export interface ChatColorPickerProps {
  value: ChatLogColor
  onChange: (color: ChatLogColor) => void
  /** The group's accessible name. */
  label?: string
}

/** The swatches a participant picks their `ChatLog` colour from. */
export function ChatColorPicker({ value, onChange, label = 'Colour' }: ChatColorPickerProps) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {CHAT_LOG_COLORS.map(color => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={color === value}
          aria-label={color}
          title={color}
          onClick={() => onChange(color)}
          style={{
            width: 22, height: 22, padding: 0, borderRadius: '50%', border: 'none', cursor: 'pointer',
            background: colorVar(color),
            outline: color === value ? '2px solid var(--color-text-primary)' : 'none', outlineOffset: 2,
          }}
        />
      ))}
    </div>
  )
}
