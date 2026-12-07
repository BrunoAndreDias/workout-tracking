import { describe, expect, it } from 'vitest'
import { servePort } from './port.ts'

describe('servePort', () => {
  it('serves on 4173 when PORT is unset', () => {
    expect(servePort({})).toBe(4173)
  })

  it('reads PORT', () => {
    expect(servePort({ PORT: '8080' })).toBe(8080)
  })

  it.each(['abc', '', '0', '1.5', '-1', '65536'])('refuses PORT=%j instead of listening somewhere else', (port) => {
    expect(() => servePort({ PORT: port })).toThrow(`PORT needs a whole number from 1 to 65535, not ${JSON.stringify(port)}`)
  })
})
