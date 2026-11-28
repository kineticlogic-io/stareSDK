/**
 * Helpers for `Aesthetic` (#52), split out per react-refresh/only-export-components.
 */

/**
 * ＦＵＬＬＷＩＤＴＨ: maps printable ASCII (`!`–`~`) to its fullwidth form (U+FF01–U+FF5E) and a
 * space to the ideographic space (U+3000). Everything else passes through unchanged.
 */
export function toFullwidth(text: string): string {
  let out = ''
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    if (code === 0x20) out += '　'
    else if (code >= 0x21 && code <= 0x7e) out += String.fromCodePoint(code + 0xfee0)
    else out += ch
  }
  return out
}
