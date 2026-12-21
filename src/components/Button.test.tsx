// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { act } from 'react'
import type { ComponentProps } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { Button } from './Button.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | null = null

function renderButton(props: ComponentProps<typeof Button>): HTMLButtonElement {
  const container = document.createElement('div')
  root = createRoot(container)
  act(() => root?.render(<Button {...props} />))
  return container.querySelector('button') as HTMLButtonElement
}

function hover(button: HTMLButtonElement) {
  act(() => { button.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })) })
}

afterEach(() => {
  act(() => root?.unmount())
  root = null
})

describe('Button floating', () => {
  it('gives a transparent variant a solid glass surface, border and shadow', () => {
    const button = renderButton({ variant: 'secondary', floating: true, children: 'Jump to latest' })
    expect(button.style.background).toBe('var(--color-glass-bg)')
    expect(button.style.border).toBe('1px solid var(--color-glass-border)')
    expect(button.style.boxShadow).toBe('var(--shadow-standard)')
    expect(button.className).toBe('ui-button ui-button--secondary ui-button--floating')
  })

  it('shows hover by turning the border to the accent, keeping the solid fill', () => {
    const button = renderButton({ variant: 'ghost', floating: true, children: 'Jump' })
    hover(button)
    expect(button.style.background).toBe('var(--color-glass-bg)')
    expect(button.style.border).toBe('1px solid var(--color-accent)')
  })

  it('animates only transform', () => {
    const button = renderButton({ variant: 'secondary', floating: true, children: 'Jump' })
    expect(button.style.transition).toBe('transform 0.1s')
  })

  it('keeps a solid variant its own fill and only adds the shadow', () => {
    const button = renderButton({ variant: 'primary', floating: true, children: 'Go' })
    expect(button.style.background).toBe('var(--look-primary-bg, var(--color-accent))')
    expect(button.style.boxShadow).toBe('var(--shadow-standard)')
  })
})

describe('Button without floating', () => {
  it('keeps the transparent secondary look and no shadow', () => {
    const button = renderButton({ variant: 'secondary', children: 'Cancel' })
    expect(button.style.background).toBe('transparent')
    expect(button.style.boxShadow).toBe('')
    expect(button.className).toBe('ui-button ui-button--secondary')
  })
})

describe('Button active', () => {
  it('lifts to the opaque strong highlight with the highlight colour, and no accent outline', () => {
    const button = renderButton({ variant: 'ghost', size: 'xs', active: true, icon: <svg />, 'aria-label': 'Map Layers' })
    expect(button.style.background).toBe('var(--highlight-bg-strong)')
    expect(button.style.color).toBe('var(--highlight-fg)')
    expect(button.style.border).toBe('1px solid var(--color-glass-border)')
  })

  it('keeps the same lift on hover', () => {
    const button = renderButton({ variant: 'ghost', active: true, children: 'On' })
    hover(button)
    expect(button.style.background).toBe('var(--highlight-bg-strong)')
    expect(button.style.border).toBe('1px solid var(--color-glass-border)')
  })
})
