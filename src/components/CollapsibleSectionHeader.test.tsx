// @vitest-environment jsdom
import type { ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { CollapsibleSectionHeader } from './CollapsibleSectionHeader.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root | null = null

async function render(element: ReactElement) {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => { root!.render(element) })
}

afterEach(async () => {
  if (root) {
    await act(async () => { root!.unmount() })
    root = null
  }
  container.remove()
})

function header(): HTMLButtonElement {
  return container.querySelector('button[aria-label="Section"]') as HTMLButtonElement
}

describe('CollapsibleSectionHeader — no trailing content', () => {
  it('toggles via click', async () => {
    const onToggle = vi.fn()
    await render(<CollapsibleSectionHeader label="Section" expanded={false} onToggle={onToggle} />)
    await act(async () => { header().click() })
    expect(onToggle).toHaveBeenCalledTimes(1)
  })

  it('toggles via Enter', async () => {
    const onToggle = vi.fn()
    await render(<CollapsibleSectionHeader label="Section" expanded={false} onToggle={onToggle} />)
    await act(async () => {
      header().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(onToggle).toHaveBeenCalledTimes(1)
  })

  it('toggles via Space', async () => {
    const onToggle = vi.fn()
    await render(<CollapsibleSectionHeader label="Section" expanded={false} onToggle={onToggle} />)
    await act(async () => {
      header().dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    })
    expect(onToggle).toHaveBeenCalledTimes(1)
  })

  it('does not toggle on an unrelated key', async () => {
    const onToggle = vi.fn()
    await render(<CollapsibleSectionHeader label="Section" expanded={false} onToggle={onToggle} />)
    await act(async () => {
      header().dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    })
    expect(onToggle).not.toHaveBeenCalled()
  })

  it('reflects expanded state via aria-expanded', async () => {
    const onToggle = vi.fn()
    await render(<CollapsibleSectionHeader label="Section" expanded onToggle={onToggle} />)
    expect(header().getAttribute('aria-expanded')).toBe('true')
  })

  it('renders no trailing wrapper when trailing is absent', async () => {
    const onToggle = vi.fn()
    await render(<CollapsibleSectionHeader label="Section" expanded={false} onToggle={onToggle} />)
    // Only the toggle button itself — no sibling wrapper div for trailing content.
    expect(container.querySelectorAll('button').length).toBe(1)
  })
})

describe('CollapsibleSectionHeader — with trailing content', () => {
  it('renders trailing as a sibling of the toggle button, not a descendant (WR-02)', async () => {
    const onToggle = vi.fn()
    await render(
      <CollapsibleSectionHeader
        label="Section"
        expanded={false}
        onToggle={onToggle}
        trailing={<button data-testid="trailing-btn">Trailing</button>}
      />,
    )
    const trailingBtn = container.querySelector('[data-testid="trailing-btn"]') as HTMLElement
    expect(trailingBtn).toBeTruthy()
    // The trailing button must NOT be a descendant of the toggle <button> — nesting one
    // interactive control inside another is the exact WAI-ARIA violation fixed.
    expect(header().contains(trailingBtn)).toBe(false)
  })

  it('clicking trailing content does not also toggle the section', async () => {
    const onToggle = vi.fn()
    const onTrailingClick = vi.fn()
    await render(
      <CollapsibleSectionHeader
        label="Section"
        expanded={false}
        onToggle={onToggle}
        trailing={<button data-testid="trailing-btn" onClick={onTrailingClick}>Trailing</button>}
      />,
    )
    const trailingBtn = container.querySelector('[data-testid="trailing-btn"]') as HTMLElement
    await act(async () => { trailingBtn.click() })
    expect(onTrailingClick).toHaveBeenCalledTimes(1)
    expect(onToggle).not.toHaveBeenCalled()
  })

  it("trailing's own keydown never bubbles to the header's onToggle", async () => {
    const onToggle = vi.fn()
    await render(
      <CollapsibleSectionHeader
        label="Section"
        expanded={false}
        onToggle={onToggle}
        trailing={<button data-testid="trailing-btn">Trailing</button>}
      />,
    )
    const trailingBtn = container.querySelector('[data-testid="trailing-btn"]') as HTMLElement
    await act(async () => {
      trailingBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(onToggle).not.toHaveBeenCalled()
    await act(async () => {
      trailingBtn.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    })
    expect(onToggle).not.toHaveBeenCalled()
  })

  it('the toggle button itself is still keyboard-reachable and toggles when trailing is present', async () => {
    const onToggle = vi.fn()
    await render(
      <CollapsibleSectionHeader
        label="Section"
        expanded={false}
        onToggle={onToggle}
        trailing={<button data-testid="trailing-btn">Trailing</button>}
      />,
    )
    await act(async () => {
      header().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(onToggle).toHaveBeenCalledTimes(1)
  })
})
