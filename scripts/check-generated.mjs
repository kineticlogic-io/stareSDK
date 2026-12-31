// check-generated.mjs — rebuilds the committed generated output (the component guide under
// docs/) and fails when the rebuild differs from what is committed.
import { execFileSync, spawnSync } from 'node:child_process'

// The built output only; docs/ also holds hand-written sources.
const GENERATED = [':(glob)docs/*.html', 'docs/assets']

// `shell` lets the same call find npm on Windows (npm.cmd) and elsewhere.
const run = spawnSync('npm', ['run', 'docs'], { stdio: 'inherit', shell: true })
if (run.status !== 0) {
  console.error('npm run docs failed')
  process.exit(run.status ?? 1)
}

const changed = execFileSync('git', ['status', '--porcelain', '--', ...GENERATED], { encoding: 'utf8' }).trim()
if (changed) {
  console.error('Generated output differs from what is committed. Rebuild it and commit the result:')
  console.error(changed)
  process.exit(1)
}
console.log('Generated output matches what is committed.')
