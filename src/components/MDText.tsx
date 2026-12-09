/**
 * MDText — the single markdown-render surface for CODEX (wiki) and the AI Assistant
 * (Quick task 260828-fgu).
 *
 * WHY: before this file, `wiki/ArticleBody.tsx`, `wiki/ArticleEditor.tsx`,
 * `analysis/ChatMessage.tsx`, and `analysis/ToolResultView.tsx` each hand-instantiated
 * `ReactMarkdown` with their own plugin list and their own table override — four places to
 * keep the XSS policy, the gfm plugin, and now the mermaid renderer in sync. One component,
 * one policy.
 *
 * SECURITY (T-78-30 / T-FGU-01): this component NEVER accepts or applies a `rehypePlugins`
 * prop and NEVER imports `rehype-raw`. Markdown renders through react-markdown's default safe
 * AST pipeline only — raw HTML embedded in source markdown is never interpreted. Do not add a
 * `rehypePlugins` prop "for convenience" — that reopens the stored-XSS hole this component
 * exists to close across all four call sites at once.
 *
 * D-1 — `variant` is a closed union (`'wiki' | 'chat' | 'tool'`), not a free-form `className`.
 * The three prose skins are genuinely different (15px serif-ish wiki prose vs 12px chat vs 12px
 * mono tool output) and were tuned by prior UAT rounds; collapsing them into one look would be
 * a visual regression, not a simplification.
 *
 * D-2 — the prose rules for all three classes MDText emits (`.wiki-md`, `.chat-md`,
 * `.tool-result-md`) ship in `styles.css` (global.css), not a runtime `<style>`, so a strict
 * content security policy allows them and no consumer carries markdown styles of its own.
 *
 * D-4 — mermaid is loaded lazily; see `mermaidRender.ts`'s header comment for the full
 * rationale (bundle size + jsdom test isolation). `MermaidDiagram` renders each fence.
 *
 * D-5 — mermaid dispatch happens on the `pre` override, not the `code` override. Overriding
 * `code` would leave the diagram wrapped in the active skin's `<pre>` (background, border,
 * `overflow-x`), which looks broken. `mermaidPre` inspects its single React child element for a
 * `className` matching `language-mermaid` and swaps the whole block for `<MermaidDiagram>`.
 *
 * D-6 — caller `components` are merged UNDER MDText's `pre` override:
 * `{ ...defaults, ...props.components, pre: mermaidPre }` — a caller can never accidentally
 * disable mermaid dispatch by supplying its own `pre` override. No current caller does.
 */
import { isValidElement, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remend from 'remend'
import type { Components } from 'react-markdown'
import type { PluggableList } from 'unified'

// Re-exported so every `components` override a caller builds (table wrappers, heading
// anchors, link overrides, footnote-section suppression) can type against MDText's own prop
// shape without importing `react-markdown` directly — keeps `ui/MDText.tsx` (and
// `notebook/MarkdownCell.tsx`, the one deliberately unmigrated call site, D-3) as the only two
// files in `src` importing from `'react-markdown'`.
export type { Components } from 'react-markdown'
import { MermaidDiagram } from './MermaidDiagram.js'

export type MDTextVariant = 'wiki' | 'chat' | 'tool'

const VARIANT_CLASS: Record<MDTextVariant, string> = {
  wiki: 'wiki-md',
  chat: 'chat-md',
  tool: 'tool-result-md',
}

// Table wrapper margin-bottom per variant — matches each surface's pre-existing override
// byte-for-byte so no call site shifts by so much as 2px (wiki 0.6em, chat/tool 0.4em).
const TABLE_MARGIN: Record<MDTextVariant, string> = {
  wiki: '0.6em',
  chat: '0.4em',
  tool: '0.4em',
}

const MERMAID_LANG_RE = /(^|\s)language-mermaid(\s|$)/

function extractText(node: ReactNode): string {
  if (typeof node === 'string') return node
  if (typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractText).join('')
  return ''
}

/** D-5: inspects the single React child of `<pre>`; if it is a `<code className="language-
 *  mermaid">` element, dispatches to `<MermaidDiagram>` instead of the default `<pre><code>`. */
function mermaidPre({ children }: { children?: ReactNode }) {
  const child = Array.isArray(children) ? children[0] : children
  if (isValidElement<{ className?: string; children?: ReactNode }>(child)) {
    const className = child.props.className
    if (className && MERMAID_LANG_RE.test(className)) {
      return <MermaidDiagram code={extractText(child.props.children)} />
    }
  }
  return <pre>{children}</pre>
}

function buildDefaultComponents(variant: MDTextVariant): Components {
  return {
    table: ({ children }) => (
      <div style={{ overflowX: 'auto', marginBottom: TABLE_MARGIN[variant] }}>
        <table>{children}</table>
      </div>
    ),
    pre: mermaidPre,
  }
}

export interface MDTextProps {
  markdown: string
  /** Defaults to `'wiki'`. */
  variant?: MDTextVariant
  /** Applied IN ADDITION to `remarkGfm`, which is always first and non-negotiable. */
  remarkPlugins?: PluggableList
  /** Merged UNDER MDText's own defaults per D-6 — a caller can override `table` but never
   *  disable the mermaid `pre` dispatcher. */
  components?: Components
  /** True while `markdown` is still arriving: remend closes its unfinished bold, italics, inline
   *  code and links so they render styled instead of as raw markers. An unfinished link shows as
   *  its text until its URL arrives. */
  streaming?: boolean
}

const REMEND_OPTIONS = { linkMode: 'text-only', images: false, katex: false, inlineKatex: false } as const

export function MDText({ markdown, variant = 'wiki', remarkPlugins, components, streaming = false }: MDTextProps) {
  const merged: Components = {
    ...buildDefaultComponents(variant),
    ...components,
    pre: mermaidPre,
  }

  return (
    <div className={VARIANT_CLASS[variant]}>
      <ReactMarkdown remarkPlugins={[remarkGfm, ...(remarkPlugins ?? [])]} components={merged}>
        {streaming ? remend(markdown, REMEND_OPTIONS) : markdown}
      </ReactMarkdown>
    </div>
  )
}
