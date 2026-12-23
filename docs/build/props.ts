// Reads each component's props from its TypeScript type, so the guide's props tables are written
// by the compiler from the same source the package ships.
import { join } from 'node:path'
import ts from 'typescript'

export interface PropRow {
  name: string
  type: string
  optional: boolean
  /** The prop's doc comment, as plain text. */
  doc: string
}

/** The package's entry points: the main entry and every subpath export. */
const ENTRIES = ['index', 'chart', 'code-editor', 'flow-canvas', 'graph-view', 'map-view', 'network-graph', 'notebook-output', 'windows']

/** A type written longer than this shows as the checker's shorter name for it. */
const MAX_TYPE_LENGTH = 90

export interface PropsReader {
  /** The props of an exported component, or `undefined` when `name` is not a component with props. */
  propsOf(name: string): PropRow[] | undefined
}

export function createPropsReader(root: string): PropsReader {
  const srcDir = join(root, 'src')
  const program = ts.createProgram(ENTRIES.map(e => join(srcDir, `${e}.ts`)), {
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    skipLibCheck: true,
    noEmit: true,
  })
  const checker = program.getTypeChecker()
  const exported = new Map<string, ts.Symbol>()
  for (const e of ENTRIES) {
    const file = program.getSourceFile(join(srcDir, `${e}.ts`))
    const moduleSymbol = file && checker.getSymbolAtLocation(file)
    if (!moduleSymbol) continue
    for (const sym of checker.getExportsOfModule(moduleSymbol)) {
      if (!exported.has(sym.name)) exported.set(sym.name, sym)
    }
  }

  /** `'xs' | 'sm' | 'md'` for a prop typed by a named union of literals such as `ButtonSize`. */
  const literalUnion = (type: ts.Type): string | undefined => {
    const union = checker.getNonNullableType(type)
    if (!union.isUnion() || !union.aliasSymbol) return undefined
    if (!union.types.every(t => t.isLiteral() || (t.flags & ts.TypeFlags.BooleanLiteral) !== 0)) return undefined
    // The alias as written keeps its members in source order; the checker's order can vary.
    const alias = union.aliasSymbol.declarations?.find(ts.isTypeAliasDeclaration)
    return alias?.type.getText().replace(/\s+/g, ' ').replace(/^\| /, '')
  }

  const rowOf = (prop: ts.Symbol, at: ts.Node): PropRow | undefined => {
    const decl = prop.declarations?.[0]
    // Only props the package declares, not the DOM attributes some props types extend.
    if (!decl || !decl.getSourceFile().fileName.startsWith(srcDir)) return undefined
    const resolved = checker.getTypeOfSymbolAtLocation(prop, at)
    const written = ts.isPropertySignature(decl) && decl.type ? decl.type.getText().replace(/\s+/g, ' ') : undefined
    const type = literalUnion(resolved) ?? (written && written.length <= MAX_TYPE_LENGTH ? written : checker.typeToString(resolved))
    return {
      name: prop.name,
      type,
      optional: (prop.flags & ts.SymbolFlags.Optional) !== 0,
      doc: ts.displayPartsToString(prop.getDocumentationComment(checker)).replace(/\s+/g, ' ').trim(),
    }
  }

  return {
    propsOf(name) {
      const exportSym = exported.get(name)
      if (!exportSym) return undefined
      const sym = exportSym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exportSym) : exportSym
      const decl = sym.valueDeclaration ?? sym.declarations?.[0]
      if (!decl) return undefined
      const signature = checker.getTypeOfSymbolAtLocation(sym, decl).getCallSignatures()[0]
      const param = signature?.parameters[0]
      if (!param) return undefined
      const propsType = checker.getTypeOfSymbolAtLocation(param, decl)
      const rows = propsType.getProperties().map(p => rowOf(p, decl)).filter((r): r is PropRow => r !== undefined)
      return rows.length ? rows : undefined
    },
  }
}
