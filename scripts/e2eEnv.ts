import { setOnly } from '../server/env.ts'
import { parsePort } from '../server/port.ts'

type E2eEnv = {
  readonly appUrl: string | null
  readonly workoutDb: string | null
  readonly shots: string
  readonly port: number | null
  readonly jobs: number | null
  readonly verbose: boolean
}

const DEFAULT_SHOTS = 'e2e/shots'

function jobCount(text: string): number {
  const n = Number(text)
  if (!Number.isInteger(n) || n < 1) throw new Error(`E2E_JOBS needs a whole number of 1 or more, not ${JSON.stringify(text)}`)
  return n
}

function verboseFlag(flag: string | undefined): boolean {
  if (flag !== undefined && flag !== '1') throw new Error(`E2E_VERBOSE is 1 or unset, not ${JSON.stringify(flag)}`)
  return flag === '1'
}

export function e2eEnv(processEnv: NodeJS.ProcessEnv): E2eEnv {
  const env = setOnly(processEnv)
  return {
    appUrl: env.APP_URL ?? null,
    workoutDb: env.WORKOUT_DB ?? null,
    shots: env.SHOTS ?? DEFAULT_SHOTS,
    port: env.E2E_PORT === undefined ? null : parsePort('E2E_PORT', env.E2E_PORT),
    jobs: env.E2E_JOBS === undefined ? null : jobCount(env.E2E_JOBS),
    verbose: verboseFlag(env.E2E_VERBOSE),
  }
}
