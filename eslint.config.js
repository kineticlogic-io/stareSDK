import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'
import { RAW_COLOR_LITERAL_SELECTORS } from './eslint/colorLiteralGate.js'

// The Kinetic Logic base config (engineering-standards/template/config/typescript) plus stareSDK's
// raw-colour-literal gate. Flat config merges by rule name, and a later block replaces an earlier
// one's options for the files it covers. A genuine exception is a per-site
// `eslint-disable-next-line <rule> -- <reason>`; the one file-level exemption is the palette
// sources in docs/decisions/0001-design-tokens-and-palette-sources.md.

const TESTS = ['src/**/*.test.{ts,tsx}']

const PALETTE_SOURCES = [
  'src/styles/chromeTheme.ts',
  'src/internal/colorRamps.ts',
  'src/components/ColorPicker.tsx',
  'src/components/badgeTokens.ts',
]

const EMPTY_CATCH = {
  selector: "CallExpression[callee.property.name='catch'] > ArrowFunctionExpression[body.type='BlockStatement'][body.body.length=0]",
  message: "Handle the error: propagate it, log it, show a toast, or say why nothing is lost with ignoreError('<reason>') from lib/log.",
}

export default defineConfig([
  globalIgnores(['dist', 'docs/assets', 'docs/vaporwave']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended, reactHooks.configs.flat.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { project: './tsconfig.lint.json', tsconfigRootDir: import.meta.dirname } },
    rules: {
      'react-hooks/exhaustive-deps': 'error',
      // A function is a short list of named steps; a component is one hook per concern.
      'max-lines-per-function': ['error', { max: 100, skipBlankLines: true, skipComments: true }],
      'max-params': ['error', 7],
      // A JSX handler may be async: React ignores its result, and each handler catches its own errors.
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
      'no-restricted-syntax': ['error', EMPTY_CATCH, ...RAW_COLOR_LITERAL_SELECTORS],
    },
  },
  {
    files: PALETTE_SOURCES,
    rules: { 'no-restricted-syntax': ['error', EMPTY_CATCH] },
  },
  {
    // Test doubles: async mocks that never await, and vi.fn() members read off typed objects.
    // Tests assert literal expected colours, so the colour gate does not apply to them.
    files: TESTS,
    rules: {
      // describe() callbacks group cases; the rule cannot tell them from a case body.
      'max-lines-per-function': 'off',
      'no-restricted-syntax': ['error', EMPTY_CATCH],
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/unbound-method': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: TESTS,
    rules: { 'no-console': 'error' },
  },
])
