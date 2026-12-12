import { describe, expect, it } from 'vitest'
import { envOf } from './env.ts'

const TEST_DB = { WORKOUT_TEST: '1', WORKOUT_DB: '/tmp/env-test.sqlite' }

describe('envOf', () => {
  it('listens on 127.0.0.1:4173 when HOST and PORT are unset', () => {
    expect(envOf(TEST_DB)).toMatchObject({ host: '127.0.0.1', port: 4173 })
  })

  it('treats an empty HOST as unset, so it never binds every interface by accident', () => {
    expect(envOf({ ...TEST_DB, HOST: '' }).host).toBe('127.0.0.1')
  })

  it.each(['0.0.0.0', '::', 'localhost', 'goku.local'])('reads HOST=%j', (host) => {
    expect(envOf({ ...TEST_DB, HOST: host }).host).toBe(host)
  })

  it.each([' ', '0.0.0.0 ', 'http://localhost', 'a b'])('refuses HOST=%j instead of guessing where to listen', (host) => {
    expect(() => envOf({ ...TEST_DB, HOST: host })).toThrow(`HOST needs an IP address or a host name, not ${JSON.stringify(host)}`)
  })

  it('reads PORT, and treats an empty one as unset', () => {
    expect(envOf({ ...TEST_DB, PORT: '8080' }).port).toBe(8080)
    expect(envOf({ ...TEST_DB, PORT: '' }).port).toBe(4173)
  })

  it.each(['abc', ' ', '0', '1.5', '-1', '65536'])('refuses PORT=%j instead of listening somewhere else', (port) => {
    expect(() => envOf({ ...TEST_DB, PORT: port })).toThrow(`PORT needs a whole number from 1 to 65535, not ${JSON.stringify(port)}`)
  })

  it.each(['true', '0', 'yes'])('refuses WORKOUT_TEST=%j, which would otherwise open the real database', (flag) => {
    expect(() => envOf({ ...TEST_DB, WORKOUT_TEST: flag })).toThrow(`WORKOUT_TEST is 1 or unset, not ${JSON.stringify(flag)}`)
  })

  it('treats an empty WORKOUT_DB as unset, which a test server refuses', () => {
    expect(envOf(TEST_DB).db).toBe('/tmp/env-test.sqlite')
    expect(() => envOf({ WORKOUT_TEST: '1', WORKOUT_DB: '' })).toThrow('WORKOUT_TEST=1 needs its own WORKOUT_DB')
  })

  it('keeps feedback off on a test server whose WORKOUT_FAKE_GH is empty', () => {
    expect(envOf({ ...TEST_DB, WORKOUT_FAKE_GH: '' }).feedback.enabled).toBe(false)
    expect(envOf({ ...TEST_DB, WORKOUT_FAKE_GH: '/tmp/gh' }).feedback.enabled).toBe(true)
  })

  it('hands on only the variables that are set', () => {
    expect(envOf({ ...TEST_DB, HOST: '', SHOTS: '' }).env).toEqual(TEST_DB)
  })
})
