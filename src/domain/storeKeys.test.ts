import { describe, expect, it } from 'vitest'
import source from './storeKeys.ts?raw'

describe('storeKeys.ts', () => {
  it('imports nothing, so the Node server can import it without the browser’s domain graph', () => {
    expect(source).not.toMatch(/^import /m)
  })
})
