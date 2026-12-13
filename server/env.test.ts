import { describe, expect, it } from 'vitest'
import { envOf, serveAddress } from './env.ts'

describe('envOf', () => {
  it('reads a set variable', () => {
    expect(envOf({ NAME: 'x' }).text('NAME')).toBe('x')
  })

  it.each([{}, { NAME: '' }])('treats %j as unset', (env) => {
    expect(envOf(env).text('NAME')).toBeUndefined()
  })

  it('falls back for a port that is unset or empty', () => {
    expect(envOf({}).port('PORT', 4173)).toBe(4173)
    expect(envOf({ PORT: '' }).port('PORT', 4173)).toBe(4173)
  })

  it('reads a port', () => {
    expect(envOf({ PORT: '8080' }).port('PORT', 4173)).toBe(8080)
  })

  it.each(['abc', ' ', '0', '1.5', '-1', '65536'])('refuses PORT=%j instead of listening somewhere else', (port) => {
    expect(() => envOf({ PORT: port }).port('PORT', 4173)).toThrow(`PORT needs a whole number from 1 to 65535, not ${JSON.stringify(port)}`)
  })
})

describe('serveAddress', () => {
  it('listens on 127.0.0.1:4173 by default', () => {
    expect(serveAddress({})).toEqual({ host: '127.0.0.1', port: 4173 })
  })

  it('does not bind every interface when HOST is empty', () => {
    expect(serveAddress({ HOST: '', PORT: '' })).toEqual({ host: '127.0.0.1', port: 4173 })
  })

  it('reads HOST and PORT', () => {
    expect(serveAddress({ HOST: '0.0.0.0', PORT: '8080' })).toEqual({ host: '0.0.0.0', port: 8080 })
  })
})
