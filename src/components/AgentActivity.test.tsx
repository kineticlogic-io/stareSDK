// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import type { ReactElement } from 'react'
import { describe, it, expect, afterEach } from 'vitest'
import { AgentActivity } from './AgentActivity.js'
import type { AgentActivityAgent } from './AgentActivity.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: Array<() => void> = []
afterEach(() => {
  cleanups.splice(0).forEach((f) => f())
})

function render(ui: ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(ui))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
  return { container, rerender: (next: ReactElement) => act(() => root.render(next)) }
}

const gis: AgentActivityAgent = {
  id: 'gis',
  name: 'GIS analyst',
  state: 'working',
  current: 'Querying features',
  steps: [
    { kind: 'call', label: 'Querying features', detail: '{"layer_id": "l-1"}' },
    { kind: 'result', label: 'Querying features', detail: '{"count": 3}' },
  ],
  thinking: 'one\ntwo\nthree\nfour',
}
const tracks: AgentActivityAgent = { id: 'tracks', name: 'Track analyst', state: 'done', steps: [] }

function toggles(container: HTMLElement) {
  return [...container.querySelectorAll('button.ui-disclosure__toggle')] as HTMLButtonElement[]
}

describe('AgentActivity', () => {
  describe('while agents work', () => {
    it('shows a row per agent with its state and what it is doing now', () => {
      const { container } = render(<AgentActivity agents={[gis, tracks]} summary="Asked 2 agents, 1 tool call" folded={false} />)
      const rows = [...container.querySelectorAll('li')].map(li => li.textContent)
      expect(rows[0]).toContain('GIS analyst')
      expect(rows[0]).toContain('Querying features')
      expect(rows[0]).toContain('Working')
      expect(rows[1]).toContain('Track analyst')
      expect(rows[1]).toContain('Done')
    })

    it('opens a row to its steps and the last lines of its thinking, then all of it', () => {
      const { container } = render(<AgentActivity agents={[gis]} summary="s" folded={false} />)
      act(() => toggles(container)[1].click())
      expect(container.textContent).toContain('CALL')
      expect(container.textContent).toContain('RESULT')
      expect(container.textContent).toContain('two\nthree\nfour')
      expect(container.textContent).not.toContain('one')
      const thinking = toggles(container).find(t => t.textContent === 'Thinking')
      act(() => thinking?.click())
      expect(container.textContent).toContain('one\ntwo\nthree\nfour')
    })

    it('opens a step to its detail', () => {
      const { container } = render(<AgentActivity agents={[gis]} summary="s" folded={false} />)
      act(() => toggles(container)[1].click())
      act(() => toggles(container)[2].click())
      expect(container.querySelector('pre')?.textContent).toBe('{"layer_id": "l-1"}')
    })
  })

  describe('folding', () => {
    it('folds to its summary once the answer streams, and reopens on click', () => {
      const { container, rerender } = render(<AgentActivity agents={[gis]} summary="Asked 1 agent" folded={false} />)
      expect(container.querySelector('li')).toBeTruthy()
      rerender(<AgentActivity agents={[gis]} summary="Asked 1 agent" folded />)
      expect(container.querySelector('li')).toBeNull()
      expect(container.textContent).toContain('Asked 1 agent')
      act(() => toggles(container)[0].click())
      expect(container.querySelector('li')).toBeTruthy()
    })
  })

  describe('empty and ended', () => {
    it('renders nothing without agents', () => {
      const { container } = render(<AgentActivity agents={[]} summary="s" folded={false} />)
      expect(container.innerHTML).toBe('')
    })

    it('says when the analyst stopped the turn', () => {
      const { container } = render(<AgentActivity agents={[{ ...gis, state: 'failed' }]} summary="s" folded interrupted />)
      expect(container.textContent).toContain('Interrupted by user…')
    })
  })
})
