# 0003. stareSDK works under a strict Content Security Policy

- **Status:** accepted
- **Date:** 2026-12-14
- **Issue:** #68

## Context

Apps built on stareSDK run under `style-src 'self' 'nonce-…'` with no `'unsafe-inline'`
(W3C Content Security Policy Level 3, https://www.w3.org/TR/CSP3/). Under that policy the browser
refuses inline `<style>` elements and `style` attributes in markup unless they carry the page's
nonce, so a component that creates either breaks in production.

## Decision

- Static CSS ships in `styles.css`.
- Runtime styles are set through CSSOM (`element.style`), which the policy allows.
- A `<style>` element created at runtime carries the nonce from `getCspNonce()`, read from
  `<meta property="csp-nonce" nonce="…">` or set with `setCspNonce()`.
- Outside markup (SVG from Mermaid, HTML for map popups) is mounted with `mountSvg` or `mountHtml`,
  which apply its `style` attributes through CSSOM. They take markup that is already safe and are
  not sanitisers.

## Alternatives considered

- Requiring `'unsafe-inline'` in apps: weakens every app's policy to suit one library.
- Hash-based allowances: hashes cannot cover styles generated at runtime.

## Consequences

Third-party libraries that inject styles (CodeMirror, Mermaid, framer-motion) are configured with
the nonce. A new dependency that injects un-nonced styles cannot be used as is.
