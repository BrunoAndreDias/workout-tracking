import type { HtmlTagDescriptor, Plugin } from 'vite'

export const fontPreloads = (fileNames: readonly string[]): HtmlTagDescriptor[] =>
  fileNames
    .filter((name) => name.endsWith('.woff2'))
    .sort()
    .map((name) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: `/${name}` }, injectTo: 'head' }))

export const fontPreloadHtml = (): Plugin => ({
  name: 'workout-font-preload',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler: (_html, { bundle }) => fontPreloads(Object.keys(bundle ?? {})) },
})
