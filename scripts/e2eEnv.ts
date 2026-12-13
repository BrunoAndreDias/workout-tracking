import { envOf } from '../server/env.ts'

export function e2eEnv(env: NodeJS.ProcessEnv) {
  const read = envOf(env)
  return {
    appUrl: read.text('APP_URL'),
    workoutDb: read.text('WORKOUT_DB'),
    shots: read.text('SHOTS') ?? 'e2e/shots',
    port: read.text('E2E_PORT'),
    jobs: read.text('E2E_JOBS'),
    verbose: read.text('E2E_VERBOSE') === '1',
  }
}
