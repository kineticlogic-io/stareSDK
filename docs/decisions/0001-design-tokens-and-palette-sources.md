# 0001. Design tokens are the only source of colour, and palette sources are exempt from the gate

- **Status:** accepted
- **Date:** 2026-12-14
- **Issue:** #68

## Context

stareSDK owns Kinetic Logic's design tokens. A token system holds only if nothing can bypass it,
so `eslint/colorLiteralGate.js` fails the lint on any raw hex, `rgb()` or `rgba()` literal, in
this repo and in every app that imports the gate. Some files exist to write the token values
themselves, and consist almost entirely of colour literals (about 620 between them). The Kinetic
Logic standard says lint exceptions are per site with a reason, never a file allowlist.

## Decision

- Chrome colours come only from the tokens: `var(--…)` from `styles.css` in styles, and the
  `chromeTheme.ts` theme objects in JS render paths that cannot read CSS custom properties.
- These files are palette sources, and the colour-literal gate does not apply to them as a whole:
  - `src/styles/chromeTheme.ts`: the dark and light chrome palette and every look's values for JS
    render paths.
  - `src/internal/colorRamps.ts`: the data-visualisation ramps, each copied from the table its
    publisher defines.
  - `src/components/ColorPicker.tsx`: the swatches a user picks from, where the colours are the
    feature.
  - `src/components/badgeTokens.ts`: the per-theme badge backgrounds, which `Badge`'s
    `contrastText()` parses as numbers to compute WCAG contrast, so a `var()` string cannot stand in.
- A palette source holds palette values only. Logic that uses them lives elsewhere and is linted.
- A new palette source is added only by amending this ADR. Anywhere else, a genuine domain colour
  is a per-site `eslint-disable-next-line no-restricted-syntax -- <reason>`.
- Test files may assert literal colour values.

## Alternatives considered

- Per-line exceptions in the palette sources: about 620 identical comments that say nothing a
  file-level statement does not, and that bury the values they annotate.
- Moving the palettes into JSON data files outside the lint: the values would lose their types
  and the theme objects their single typed definition, for no gain in what the gate catches.

## Consequences

The gate catches every new literal outside the four files. Reviewers must check that a change to
a palette source adds only palette values. The exemption list in `eslint.config.js` must match
this ADR.
