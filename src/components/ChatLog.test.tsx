// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChatColorPicker, ChatLog } from './ChatLog.js'
import type { ChatLogComposer, ChatLogEntry, ChatLogProps } from './ChatLog.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const MESSAGE: ChatLogEntry = {
  id: 'm1',
  time: '2026-12-18T05:45:10Z',
  kind: 'message',
  text: 'Copy, last at 27.1421, 56.2817 moving SW',
  author: { callsign: 'WATCH-1', color: 'amber', name: 'M. Reyes' },
  places: [{ offset: 14, length: 16 }],
}
const ALERT: ChatLogEntry = { id: 'n1', time: '2026-12-18T05:44:27Z', kind: 'notification', text: 'UNK 0417 entered NAI 3' }

let root: Root | null = null
let host: HTMLDivElement | null = null

function render(props: Partial<ChatLogProps>) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root?.render(<ChatLog entries={[]} status="ready" {...props} />))
  return host
}

function composer(over: Partial<ChatLogComposer> = {}): ChatLogComposer {
  return { callsign: 'HAWK', color: 'green', value: 'RTB', onChange: vi.fn(), onSend: vi.fn(), ...over }
}

function press(el: Element, key: string, shiftKey = false) {
  act(() => { el.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true })) })
}

afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  root = null
  host = null
})

describe('lines', () => {
  it('shows the UTC time, the callsign in its colour with the name on hover, and the text', () => {
    const el = render({ entries: [MESSAGE] })
    const line = el.querySelector('[data-kind="message"]')
    expect(line?.textContent).toContain('[05:45:10Z]')
    const callsign = [...(line?.querySelectorAll('span') ?? [])].find(s => s.textContent === '<WATCH-1>')
    expect(callsign?.title).toBe('M. Reyes')
    expect(callsign?.style.color).toBe('var(--chat-amber)')
    expect(line?.textContent).toContain('moving SW')
  })

  it('sets notifications apart with a bell', () => {
    const el = render({ entries: [ALERT] })
    const line = el.querySelector('[data-kind="notification"]')
    expect(line?.querySelector('[aria-label="Notification"]')).not.toBeNull()
    expect(line?.textContent).toContain('UNK 0417 entered NAI 3')
  })

  it('puts a day rule before the first line of each UTC day', () => {
    const el = render({ entries: [ALERT, MESSAGE, { ...ALERT, id: 'n2', time: '2026-12-19T00:01:00Z' }] })
    expect([...el.querySelectorAll('[role="separator"]')].map(s => s.textContent)).toEqual(['18 Dec 2026', '19 Dec 2026'])
  })
})

describe('places', () => {
  it('renders each place as a chip that calls onPlace', () => {
    const onPlace = vi.fn()
    const el = render({ entries: [MESSAGE], onPlace })
    const chip = el.querySelector('button.ui-chat-place')
    expect(chip?.textContent).toBe('27.1421, 56.2817')
    act(() => (chip as HTMLButtonElement).click())
    expect(onPlace).toHaveBeenCalledWith(MESSAGE, MESSAGE.places?.[0])
  })

  it('skips places outside the text or overlapping another', () => {
    const entry = { ...MESSAGE, places: [{ offset: 14, length: 16 }, { offset: 20, length: 4 }, { offset: 90, length: 3 }] }
    const el = render({ entries: [entry] })
    expect(el.querySelectorAll('button.ui-chat-place')).toHaveLength(1)
    expect(el.querySelector('[data-kind="message"]')?.textContent).toContain(MESSAGE.text)
  })
})

describe('states', () => {
  it('shows loading, error and empty states', () => {
    expect(render({ status: 'loading' }).textContent).toContain('Loading the log')
    expect(render({ status: 'error', errorText: 'Log unavailable' }).textContent).toContain('Log unavailable')
    expect(render({ emptyText: 'Nothing logged' }).textContent).toContain('Nothing logged')
  })

  it('shows the read-only note when there is no composer', () => {
    const el = render({ entries: [MESSAGE], readOnlyNote: 'You can read this log.' })
    expect(el.textContent).toContain('You can read this log.')
    expect(el.querySelector('textarea')).toBeNull()
  })
})

describe('composer', () => {
  it('sends on Enter and breaks the line on Shift+Enter', () => {
    const c = composer()
    const el = render({ composer: c })
    const box = el.querySelector('textarea') as HTMLTextAreaElement
    press(box, 'Enter', true)
    expect(c.onSend).not.toHaveBeenCalled()
    press(box, 'Enter')
    expect(c.onSend).toHaveBeenCalledTimes(1)
  })

  it('never sends a blank message or one already sending', () => {
    const blank = composer({ value: '   ' })
    const el = render({ composer: blank })
    press(el.querySelector('textarea') as HTMLTextAreaElement, 'Enter')
    expect(blank.onSend).not.toHaveBeenCalled()
    expect((el.querySelector('button[aria-label="Send"]') as HTMLButtonElement).disabled).toBe(true)
    act(() => root?.unmount())
    const busy = composer({ sending: true })
    const el2 = render({ composer: busy })
    press(el2.querySelector('textarea') as HTMLTextAreaElement, 'Enter')
    expect(busy.onSend).not.toHaveBeenCalled()
  })

  it('shows the send error and the extra actions', () => {
    const el = render({ composer: composer({ error: 'Message not sent', actions: <button type="button">Drop</button> }) })
    expect(el.querySelector('[role="alert"]')?.textContent).toBe('Message not sent')
    expect(el.textContent).toContain('Drop')
    expect(el.textContent).toContain('<HAWK>')
  })
})

describe('older lines', () => {
  it('asks for older lines when scrolled to the top, unless they are loading or there are none', () => {
    const onLoadOlder = vi.fn()
    const scrollTop = (el: HTMLElement) => {
      const list = el.querySelector('[aria-live]') as HTMLDivElement
      list.scrollTop = 0
      act(() => { list.dispatchEvent(new Event('scroll', { bubbles: true })) })
    }
    scrollTop(render({ entries: [MESSAGE], hasOlder: true, onLoadOlder }))
    expect(onLoadOlder).toHaveBeenCalledTimes(1)
    act(() => root?.unmount())
    scrollTop(render({ entries: [MESSAGE], hasOlder: true, loadingOlder: true, onLoadOlder }))
    act(() => root?.unmount())
    scrollTop(render({ entries: [MESSAGE], hasOlder: false, onLoadOlder }))
    expect(onLoadOlder).toHaveBeenCalledTimes(1)
  })
})

describe('ChatColorPicker', () => {
  it('marks the picked colour and reports a new pick', () => {
    const onChange = vi.fn()
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    act(() => root?.render(<ChatColorPicker value="blue" onChange={onChange} />))
    expect(host.querySelector('[aria-checked="true"]')?.getAttribute('aria-label')).toBe('blue')
    act(() => (host?.querySelector('[aria-label="cyan"]') as HTMLButtonElement).click())
    expect(onChange).toHaveBeenCalledWith('cyan')
  })
})
