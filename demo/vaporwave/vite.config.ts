// Builds the PLAZA OPS vaporwave test website (#53) from `demo/vaporwave/src/` into
// `docs/vaporwave/`, served on GitHub Pages next to the component guide:
//
//   npm run demo:vaporwave          (dev server)
//   npm run demo:vaporwave:build    (writes docs/vaporwave/)
//
// Like the guide, it imports the components from `src/`, so it always shows what this checkout
// ships. `docs/vaporwave/` is generated: edit `demo/vaporwave/src/` and rebuild.
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const here = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  root: join(here, 'src'),
  base: './',
  publicDir: false,
  build: {
    outDir: join(here, '..', '..', 'docs', 'vaporwave'),
    // The folder holds this build only (the guide's own build never touches it).
    emptyOutDir: true,
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      onwarn(warning, warn) {
        if (warning.code !== 'MODULE_LEVEL_DIRECTIVE') warn(warning)
      },
    },
  },
})
