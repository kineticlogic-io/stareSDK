// Reads each live example's source out of `docs/src/demos.tsx` (and `views.tsx` for the optional
// views) so the guide's Code tab shows the code that actually runs: the example function, the
// sample data and helpers it uses from the same file, and the imports it needs, with the guide's
// `../../src/…` paths written as the package's own import paths.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

export interface DemoSource {
  /** The example as an app would write it. */
  code: string
  /** The example's file, relative to the repository root. */
  file: string
  /** First and last line of the example function in `file`. */
  lines: [number, number]
}

interface ParsedFile {
  path: string
  source: ts.SourceFile
  /** Top-level declarations by name. */
  decls: Map<string, ts.Statement>
  /** Imported names: local name → the import line's module and how the name is imported. */
  imports: Map<string, { module: string; text: string; typeOnly: boolean; isDefault: boolean }>
  /** Imports with no names, such as stylesheets, by module. */
  sideEffects: string[]
}

/** A stylesheet the example needs alongside a package entry point. */
const ENTRY_STYLES: Record<string, string[]> = {
  '@kineticlogic/staresdk/chart': ['uplot/dist/uPlot.min.css'],
  '@kineticlogic/staresdk/graph-view': ['@xyflow/react/dist/style.css'],
  '@kineticlogic/staresdk/flow-canvas': ['@xyflow/react/dist/style.css'],
  '@kineticlogic/staresdk/map-view': ['maplibre-gl/dist/maplibre-gl.css'],
}

/** `../../src/index` → `@kineticlogic/staresdk`; `../../src/map-view` → `@kineticlogic/staresdk/map-view`. */
function packagePath(module: string): string {
  const m = /^\.\.\/\.\.\/src\/(.+)$/.exec(module)
  if (!m) return module
  return m[1] === 'index' ? '@kineticlogic/staresdk' : `@kineticlogic/staresdk/${m[1]}`
}

function parse(path: string): ParsedFile {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const decls = new Map<string, ts.Statement>()
  const imports: ParsedFile['imports'] = new Map()
  const sideEffects: string[] = []
  for (const st of source.statements) {
    if (ts.isImportDeclaration(st)) {
      const module = (st.moduleSpecifier as ts.StringLiteral).text
      const clause = st.importClause
      if (!clause) {
        sideEffects.push(module)
        continue
      }
      if (clause.name) imports.set(clause.name.text, { module, text: clause.name.text, typeOnly: clause.isTypeOnly, isDefault: true })
      const named = clause.namedBindings
      if (named && ts.isNamedImports(named)) {
        for (const el of named.elements) {
          imports.set(el.name.text, { module, text: el.getText(source).replace(/^type\s+/, ''), typeOnly: clause.isTypeOnly || el.isTypeOnly, isDefault: false })
        }
      }
    } else if (ts.isFunctionDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) {
      if (st.name) decls.set(st.name.text, st)
    } else if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) decls.set(d.name.text, st)
    }
  }
  return { path, source, decls, imports, sideEffects }
}

/** Every identifier written inside `node`. */
function identifiers(node: ts.Node): Set<string> {
  const names = new Set<string>()
  const visit = (n: ts.Node) => {
    if (ts.isIdentifier(n)) names.add(n.text)
    n.forEachChild(visit)
  }
  visit(node)
  return names
}

/** The example function's source with the declarations and imports it reaches. */
function sourceOf(file: ParsedFile, name: string, root: string): DemoSource | undefined {
  const main = file.decls.get(name)
  if (!main || !ts.isFunctionDeclaration(main)) return undefined
  const included = new Set<ts.Statement>([main])
  const used = new Set<string>()
  const queue: ts.Statement[] = [main]
  while (queue.length) {
    const st = queue.pop() as ts.Statement
    for (const id of identifiers(st)) {
      const decl = file.decls.get(id)
      if (decl && !included.has(decl)) {
        included.add(decl)
        queue.push(decl)
      }
      if (file.imports.has(id)) used.add(id)
    }
  }
  // Group the used names by module, keeping the file's import order.
  const byModule = new Map<string, { named: string[]; defaultName?: string }>()
  for (const [local, imp] of file.imports) {
    if (!used.has(local)) continue
    const module = packagePath(imp.module)
    const entry = byModule.get(module) ?? { named: [] }
    if (imp.isDefault) entry.defaultName = imp.text
    else entry.named.push(imp.typeOnly ? `type ${imp.text}` : imp.text)
    byModule.set(module, entry)
  }
  const importLines: string[] = []
  for (const [module, { named, defaultName }] of byModule) {
    for (const css of ENTRY_STYLES[module] ?? []) {
      if (file.sideEffects.includes(css)) importLines.unshift(`import '${css}'`)
    }
    const parts = [defaultName, named.length ? `{ ${named.join(', ')} }` : undefined].filter(Boolean)
    importLines.push(`import ${parts.join(', ')} from '${module}'`)
  }
  const body = file.source.statements
    .filter(st => included.has(st))
    .map(st => st.getText(file.source))
    .join('\n\n')
  const start = file.source.getLineAndCharacterOfPosition(main.getStart(file.source)).line + 1
  const end = file.source.getLineAndCharacterOfPosition(main.getEnd()).line + 1
  return {
    code: `${[...new Set(importLines)].join('\n')}\n\n${body}\n`,
    file: file.path.slice(root.length + 1).split('\\').join('/'),
    lines: [start, end],
  }
}

/**
 * The source of every example in the `DEMOS` registry that is written in `demos.tsx` or
 * `views.tsx`. The token swatches and type and spacing scales come from `tokens.tsx` and have no
 * Code tab: they show the tokens, not a way to use a component.
 */
export function readDemoSources(root: string): Record<string, DemoSource> {
  const dir = join(root, 'docs', 'src')
  const demos = parse(join(dir, 'demos.tsx'))
  const views = parse(join(dir, 'views.tsx'))
  const registry = demos.decls.get('DEMOS')
  if (!registry || !ts.isVariableStatement(registry)) throw new Error('demos.tsx has no DEMOS registry')
  const init = registry.declarationList.declarations[0].initializer
  if (!init || !ts.isObjectLiteralExpression(init)) throw new Error('DEMOS is not an object literal')
  const out: Record<string, DemoSource> = {}
  for (const prop of init.properties) {
    if (!ts.isPropertyAssignment(prop) || !ts.isIdentifier(prop.initializer)) continue
    const key = ts.isStringLiteral(prop.name) ? prop.name.text : prop.name.getText(demos.source)
    const fn = prop.initializer.text
    // `const XDemo = lazy(() => import('./views')…)` is written in views.tsx.
    const lazyDecl = demos.decls.get(fn)
    const inViews = lazyDecl && ts.isVariableStatement(lazyDecl) && lazyDecl.getText(demos.source).includes("import('./views')")
    const src = sourceOf(inViews ? views : demos, fn, root)
    if (src) out[key] = src
  }
  return out
}
