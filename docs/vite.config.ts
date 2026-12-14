// Builds the stareSDK component guide (GitHub Pages) from `docs/src/` into `docs/`:
//
//   npm run docs
//
// One page per entry in `docs/build/pages.ts`, each wrapped in the shared layout by
// `docs/build/guide.ts`. Its live examples are the real components, imported from `src/`, so the
// guide always shows what this checkout ships.
//
// The pages in `docs/` and `docs/assets/` are generated: edit `docs/src/` and rebuild.
import { readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { guidePages } from './build/guide.ts'
import { PAGES } from './build/pages.ts'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string }

/** `docs/` also holds the sources, so only the previous build's output is cleared. */
function cleanOutput(): Plugin {
  return {
    name: 'staresdk-clean-docs-output',
    buildStart() {
      rmSync(join(here, 'assets'), { recursive: true, force: true })
      for (const p of PAGES) rmSync(join(here, p.file), { force: true })
    },
  }
}

export default defineConfig({
  root: join(here, 'src'),
  base: './',
  publicDir: false,
  plugins: [cleanOutput(), guidePages(root, version)],
  build: {
    outDir: here,
    emptyOutDir: false,
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      input: Object.fromEntries(PAGES.map(p => [p.file.replace(/\.html$/, ''), join(here, 'src', p.file)])),
      // framer-motion's "use client" directives mean nothing outside a server-components build.
      onwarn(warning, warn) {
        if (warning.code !== 'MODULE_LEVEL_DIRECTIVE') warn(warning)
      },
    },
  },
})
