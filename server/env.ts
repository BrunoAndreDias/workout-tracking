import { isIP } from 'node:net'
import { feedbackDeps } from './feedback.ts'
import type { FeedbackDeps } from './feedback.ts'
import { parsePort } from './port.ts'
import { dbPath } from './storeApi.ts'

const DEFAULT_HOST = '127.0.0.1'
const DEFAULT_PORT = 4173
const HOST_NAME = /^[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)*$/

type ServeConfig = {
  readonly host: string
  readonly port: number
  readonly db: string
  readonly feedback: FeedbackDeps
  readonly env: NodeJS.ProcessEnv
}

export function withoutEmpty(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value !== ''))
}

function serveHost(host: string | undefined): string {
  if (host === undefined) return DEFAULT_HOST
  if (isIP(host) === 0 && !HOST_NAME.test(host)) throw new Error(`HOST needs an IP address or a host name, not ${JSON.stringify(host)}`)
  return host
}

export function envOf(raw: NodeJS.ProcessEnv): ServeConfig {
  const env = withoutEmpty(raw)
  if (env.WORKOUT_TEST !== undefined && env.WORKOUT_TEST !== '1') throw new Error(`WORKOUT_TEST is 1 or unset, not ${JSON.stringify(env.WORKOUT_TEST)}`)
  return {
    host: serveHost(env.HOST),
    port: env.PORT === undefined ? DEFAULT_PORT : parsePort('PORT', env.PORT),
    db: dbPath(env),
    feedback: feedbackDeps(env),
    env,
  }
}
