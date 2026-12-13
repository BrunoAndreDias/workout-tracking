import { describe, expect, it } from 'vitest'
import { e2eEnv } from './e2eEnv.ts'

describe('e2eEnv', () => {
  it('puts screenshots in e2e/shots by default', () => {
    expect(e2eEnv({}).shots).toBe('e2e/shots')
  })

  it('treats empty variables as unset', () => {
    expect(e2eEnv({ SHOTS: '', APP_URL: '', WORKOUT_DB: '', E2E_PORT: '', E2E_JOBS: '', E2E_VERBOSE: '' })).toEqual({
      appUrl: undefined,
      workoutDb: undefined,
      shots: 'e2e/shots',
      port: undefined,
      jobs: undefined,
      verbose: false,
    })
  })

  it('reads what is set', () => {
    expect(e2eEnv({ SHOTS: '/tmp/s', APP_URL: 'http://x/', WORKOUT_DB: '/tmp/d', E2E_VERBOSE: '1' })).toMatchObject({ shots: '/tmp/s', appUrl: 'http://x/', workoutDb: '/tmp/d', verbose: true })
  })
})
