import type { HtmlTagDescriptor, Plugin } from 'vite'

interface Chunk {
  readonly type: 'chunk' | 'asset'
  readonly isEntry?: boolean
  readonly dynamicImports?: readonly string[]
}

export const dynamicImportPreloads = (bundle: Readonly<Record<string, Chunk>>): HtmlTagDescriptor[] =>
  Object.values(bundle)
    .flatMap((chunk) => (chunk.type === 'chunk' && chunk.isEntry ? (chunk.dynamicImports ?? []) : []))
    .sort()
    .map((name) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: '', href: `/${name}` }, injectTo: 'head' }))

export const chunkPreloadHtml = (): Plugin => ({
  name: 'workout-chunk-preload',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler: (_html, { bundle }) => dynamicImportPreloads(bundle ?? {}) },
})
