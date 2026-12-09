import { describe, expect, it } from 'vitest'
import { fontPreloads } from './fontPreloadHtml.ts'

describe('fontPreloads', () => {
  it('preloads every built woff2 font from the site root, with CORS like the stylesheet fetch', () => {
    const tags = fontPreloads(['assets/index-a.js', 'assets/public-sans-latin-400-b.woff2', 'assets/index-c.css', 'assets/newsreader-latin-500-d.woff2'])
    expect(tags).toEqual([
      { tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: '/assets/newsreader-latin-500-d.woff2' }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: '/assets/public-sans-latin-400-b.woff2' }, injectTo: 'head' },
    ])
  })

  it('adds nothing when the build has no fonts', () => {
    expect(fontPreloads(['assets/index-a.js'])).toEqual([])
  })
})
