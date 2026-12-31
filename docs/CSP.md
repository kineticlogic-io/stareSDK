# Content Security Policy

stareSDK works under a strict policy: `style-src 'self' 'nonce-…'`, with no `'unsafe-inline'`
([W3C Content Security Policy Level 3](https://www.w3.org/TR/CSP3/)). Its CSS ships in
`styles.css`, including MDText's `.wiki-md`, `.chat-md` and `.tool-result-md` prose rules. Only two things make styles at runtime,
and both take the page's nonce:

- **CodeEditor:** CodeMirror's `<style>` gets it through `EditorView.cspNonce`.
- **Mermaid diagrams (MDText, `MermaidDiagram`):**
  - While mermaid renders, the `<style>` it makes gets the nonce, and any `style` attribute set
    from script is applied through CSSOM instead.
  - The finished SVG is mounted the same way (`mountSvg`).
  - This only changes what scripts do. A `<style>` or `style` attribute in markup injected into
    the page is still refused.
- **`mountHtml(host, html)`** mounts outside HTML (map popups, for example) through the same
  pipeline, with its `style` attributes applied through CSSOM. Only body content is mounted;
  head-level content (a leading `<style>`, `<link>`, `<meta>` or `<title>`, or a full HTML
  document's `<head>`) is not.
- **Both mount functions take markup that is ALREADY safe** — sanitized HTML (DOMPurify, for
  example), or Mermaid's `securityLevel: 'strict'` output. They make it work under the policy;
  they are not sanitizers. As defense in depth they remove scripts, `<link>` elements, embeds,
  frames, `<template>`, SVG animation elements and external SVG references (`<use>`, `<feImage>`,
  patterns, gradients…), unwrap forms (keeping their content), and drop event-handler and form
  attributes, `javascript:`/`vbscript:` URLs and every `data:` URL but a non-SVG image; `<a>`
  hyperlinks are kept.
  `mountHtml` also removes `<style>` elements; `mountSvg` gives its own the nonce.

stareSDK finds the nonce in `<meta property="csp-nonce" nonce="…">`, the tag Vite's
`html.cspNonce` writes. If the server fills in that placeholder on each load, no code is needed.
Otherwise, call `setCspNonce(nonce)` before rendering. Pass the same nonce to framer-motion's
`<MotionConfig nonce>`, because some components animate with it.

Chromium reports a violation for every `style` attribute in a document parsed with DOMParser
(DOMPurify's inside mermaid, and the diagram's own), even though nothing from that parse is
applied. So a page with Mermaid diagrams logs those reports. A page without them logs none.
