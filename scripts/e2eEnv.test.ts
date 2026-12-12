import { describe, expect, it } from 'vitest'
import { e2eEnv } from './e2eEnv.ts'

describe('e2eEnv', () => {
  it('starts its own servers and saves screenshots in e2e/shots when nothing is set', () => {
    expect(e2eEnv({})).toEqual({ appUrl: null, workoutDb: null, shots: 'e2e/shots', port: null, jobs: null, verbose: false })
  })

  it('treats every empty variable as unset, as a shell template leaves them', () => {
    expect(e2eEnv({ APP_URL: '', WORKOUT_DB: '', SHOTS: '', E2E_PORT: '', E2E_JOBS: '', E2E_VERBOSE: '' })).toEqual(e2eEnv({}))
  })

  it('reads every variable that is set', () => {
    const env = { APP_URL: 'http://127.0.0.1:5199/', WORKOUT_DB: '/tmp/e2e.sqlite', SHOTS: '/tmp/shots', E2E_PORT: '5199', E2E_JOBS: '3', E2E_VERBOSE: '1' }
    expect(e2eEnv(env)).toEqual({ appUrl: 'http://127.0.0.1:5199/', workoutDb: '/tmp/e2e.sqlite', shots: '/tmp/shots', port: 5199, jobs: 3, verbose: true })
  })

  it.each([
    [{ E2E_PORT: 'abc' }, 'E2E_PORT needs a whole number from 1 to 65535, not "abc"'],
    [{ E2E_JOBS: '0' }, 'E2E_JOBS needs a whole number of 1 or more, not "0"'],
    [{ E2E_JOBS: '1.5' }, 'E2E_JOBS needs a whole number of 1 or more, not "1.5"'],
    [{ E2E_VERBOSE: 'true' }, 'E2E_VERBOSE is 1 or unset, not "true"'],
  ])('refuses %j', (env, message) => {
    expect(() => e2eEnv(env)).toThrow(message)
  })
})
