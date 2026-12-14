// A live example's frame: the running component under a Preview tab, and its source under a Code
// tab, with Copy and a link to the exact lines on GitHub. The source loads the first time a
// reader opens a Code tab.
import { Suspense, useEffect, useState, type ComponentType } from 'react'
import { TbBrandGithub, TbCopy } from 'react-icons/tb'
import { Button, TabPanel, Tabs, useToast } from '../../src/index'
import sourceNames from 'virtual:demo-source-names'

const REPO_BLOB = 'https://github.com/kineticlogic-io/stareSDK/blob/main/'

interface DemoSource {
  code: string
  file: string
  lines: [number, number]
}

let sources: Promise<Record<string, DemoSource>> | undefined
const loadSources = () => (sources ??= import('virtual:demo-sources').then(m => m.default))

const TABS = [
  { id: 'preview', label: 'Preview' },
  { id: 'code', label: 'Code' },
]

function useDemoSource(name: string, wanted: boolean) {
  const [source, setSource] = useState<DemoSource | undefined>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!wanted || source || failed) return
    let live = true
    loadSources().then(
      all => { if (live) setSource(all[name]) },
      (err: unknown) => {
        console.error(`Could not load the source of the "${name}" example`, err)
        if (live) setFailed(true)
      },
    )
    return () => { live = false }
  }, [name, wanted, source, failed])
  return { source, failed }
}

function CodeActions({ source }: { source: DemoSource }) {
  const { toast } = useToast()
  const copy = () => {
    navigator.clipboard.writeText(source.code).then(
      () => toast({ variant: 'success', message: 'Code copied to the clipboard.', duration: 2500 }),
      () => toast({ variant: 'error', message: 'Could not copy: the browser blocked clipboard access.' }),
    )
  }
  const href = `${REPO_BLOB}${source.file}#L${source.lines[0]}-L${source.lines[1]}`
  return (
    <div className="example-actions">
      <Button size="sm" variant="secondary" icon={<TbCopy />} onClick={copy}>Copy</Button>
      <a className="example-github" href={href} target="_blank" rel="noreferrer"><TbBrandGithub aria-hidden /> View on GitHub</a>
    </div>
  )
}

export function Example({ name, Demo }: { name: string; Demo: ComponentType }) {
  const [tab, setTab] = useState('preview')
  const hasCode = sourceNames.includes(name)
  const { source, failed } = useDemoSource(name, tab === 'code')
  const idPrefix = `example-${name}`
  return (
    <>
      {hasCode && (
        <div className="example-bar">
          <Tabs tabs={TABS} value={tab} onChange={setTab} aria-label={`${name} example`} size="sm" idPrefix={idPrefix} />
          {tab === 'code' && source && <CodeActions source={source} />}
        </div>
      )}
      {tab === 'preview' ? (
        <TabPanel id="preview" idPrefix={idPrefix}>
          <div className="demo"><Suspense fallback={null}><Demo /></Suspense></div>
        </TabPanel>
      ) : (
        <TabPanel id="code" idPrefix={idPrefix}>
          {source
            ? <pre className="example-code"><code>{source.code}</code></pre>
            : <div className="demo-status">{failed ? 'The code could not be loaded. Reload the page to try again.' : 'Loading code…'}</div>}
        </TabPanel>
      )}
    </>
  )
}
