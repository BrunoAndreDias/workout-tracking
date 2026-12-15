import { describe, expect, it } from 'vitest'
import { envOf, serverConfig, testMode, withoutEmpty } from './env.ts'
import { isRealDatabase } from './storeApi.ts'

const TEST = { WORKOUT_TEST: '1', WORKOUT_DB: '/tmp/treino-env-test.sqlite' }

describe('envOf', () => {
  it('serves the real database on 127.0.0.1:4173 with feedback on when nothing is set', () => {
    const config = envOf({})
    expect(config.host).toBe('127.0.0.1')
    expect(config.port).toBe(4173)
    expect(isRealDatabase(config.db)).toBe(true)
    expect(config.feedback.enabled).toBe(true)
  })

  it('reads HOST, PORT and WORKOUT_DB', () => {
    const config = envOf({ ...TEST, HOST: '0.0.0.0', PORT: '8080' })
    expect([config.host, config.port, config.db]).toEqual(['0.0.0.0', 8080, TEST.WORKOUT_DB])
  })

  it.each(['::', 'localhost', 'mac.local', '192.168.1.20'])('takes HOST=%j', (host) => {
    expect(envOf({ ...TEST, HOST: host }).host).toBe(host)
  })

  it('treats an empty variable as unset', () => {
    const config = envOf({ ...TEST, HOST: '', PORT: '', WORKOUT_FAKE_GH: '' })
    expect([config.host, config.port, config.feedback.enabled]).toEqual(['127.0.0.1', 4173, false])
    expect(() => envOf({ WORKOUT_TEST: '1', WORKOUT_DB: '' })).toThrow('WORKOUT_TEST=1 needs its own WORKOUT_DB')
  })

  it.each(['abc', '0', '65536', ' '])('refuses PORT=%j', (port) => {
    expect(() => envOf({ ...TEST, PORT: port })).toThrow(`PORT needs a whole number from 1 to 65535, not ${JSON.stringify(port)}`)
  })

  it.each([' ', 'http://mac.local', 'mac local', '-mac'])('refuses HOST=%j', (host) => {
    expect(() => envOf({ ...TEST, HOST: host })).toThrow(`HOST needs an IP address or a host name, not ${JSON.stringify(host)}`)
  })

  it.each(['0', 'true'])('refuses WORKOUT_TEST=%j rather than open the real database', (test) => {
    expect(() => envOf({ WORKOUT_TEST: test })).toThrow(`WORKOUT_TEST is 1 or unset, not ${JSON.stringify(test)}`)
  })

  it('resolves the test flag, the database and the feedback once', () => {
    const config = serverConfig({ ...TEST, WORKOUT_FAKE_GH: '/tmp/fake-gh' })
    expect([config.test, config.db, config.feedback.enabled]).toEqual([true, TEST.WORKOUT_DB, true])
    expect(serverConfig({}).test).toBe(false)
    expect(serverConfig({ WORKOUT_TEST: '' }).test).toBe(false)
  })

  it.each(['true', 'yes', '0'])('serverConfig refuses WORKOUT_TEST=%j', (test) => {
    expect(() => serverConfig({ WORKOUT_TEST: test, WORKOUT_DB: TEST.WORKOUT_DB })).toThrow(`WORKOUT_TEST is 1 or unset, not ${JSON.stringify(test)}`)
    expect(() => testMode({ WORKOUT_TEST: test })).toThrow('WORKOUT_TEST is 1 or unset')
  })
})

describe('withoutEmpty', () => {
  it('drops empty and undefined variables and keeps the rest', () => {
    expect(withoutEmpty({ A: '', B: undefined, C: '0', D: ' ' })).toEqual({ C: '0', D: ' ' })
  })
})
