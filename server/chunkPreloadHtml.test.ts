import { describe, expect, it } from 'vitest'
import { dynamicImportPreloads } from './chunkPreloadHtml.ts'

describe('dynamicImportPreloads', () => {
  it('preloads the chunks the entry imports at start, so the browser fetches them alongside the entry', () => {
    const tags = dynamicImportPreloads({
      'assets/index-a.js': { type: 'chunk', isEntry: true, dynamicImports: ['assets/App-b.js'] },
      'assets/App-b.js': { type: 'chunk', isEntry: false, dynamicImports: ['assets/later-c.js'] },
      'assets/index-d.css': { type: 'asset' },
    })
    expect(tags).toEqual([{ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: '', href: '/assets/App-b.js' }, injectTo: 'head' }])
  })

  it('adds nothing when the entry imports nothing later', () => {
    expect(dynamicImportPreloads({ 'assets/index-a.js': { type: 'chunk', isEntry: true, dynamicImports: [] } })).toEqual([])
  })
})
