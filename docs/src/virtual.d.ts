// The modules `docs/build/guide.ts` generates at build time.
declare module 'virtual:guide-search' {
  const sections: { page: string; pageTitle: string; id: string; title: string; summary: string }[]
  export default sections
}

declare module 'virtual:demo-sources' {
  const sources: Record<string, { code: string; file: string; lines: [number, number] }>
  export default sources
}

declare module 'virtual:demo-source-names' {
  const names: string[]
  export default names
}
