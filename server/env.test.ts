import { describe, expect, it } from 'vitest'
import { envOf, serveHost } from './env.ts'

describe('envOf', () => {
  it('drops empty and undefined entries so empty means unset', () => {
    expect(envOf({ HOST: '', PORT: '4000', SHOTS: undefined })).toEqual({ PORT: '4000' })
  })
})

describe('serveHost', () => {
  it('defaults to loopback, also when HOST was empty', () => {
    expect(serveHost(envOf({}))).toBe('127.0.0.1')
    expect(serveHost(envOf({ HOST: '' }))).toBe('127.0.0.1')
  })
  it('keeps an explicit host', () => {
    expect(serveHost(envOf({ HOST: '0.0.0.0' }))).toBe('0.0.0.0')
  })
  it('refuses a host with spaces', () => {
    expect(() => serveHost(envOf({ HOST: ' ' }))).toThrow('HOST needs')
  })
})
