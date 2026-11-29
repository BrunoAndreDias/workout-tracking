import { describe, expect, it } from 'vitest'
import indexHtml from '../../index.html?raw'
import source from './storeKeys.ts?raw'
import { DEVICE_KEY } from './storeKeys.ts'

describe('DEVICE_KEY', () => {
  it('is the theme key index.html reads before the bundle loads', () => {
    expect(indexHtml).toContain(`localStorage.getItem('${DEVICE_KEY.theme}')`)
  })
})

describe('storeKeys.ts', () => {
  it('imports nothing, so the Node server can import it without the browser’s domain graph', () => {
    expect(source).not.toMatch(/^import /m)
  })
})
