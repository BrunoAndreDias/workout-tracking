import { isIP } from 'node:net'
import { feedbackDeps } from './feedback.ts'
import type { FeedbackDeps } from './feedback.ts'
import { parsePort } from './port.ts'
import { dbPath } from './storeApi.ts'

type SetEnv = Readonly<Partial<Record<string, string>>>

type ServerEnv = {
  readonly host: string
  readonly port: number
  readonly db: string
  readonly feedback: FeedbackDeps
  readonly env: SetEnv
}

const DEFAULT_HOST = '127.0.0.1'
const DEFAULT_PORT = 4173
const HOST_NAME = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/i

function serveHost(host: string): string {
  if (isIP(host) === 0 && !HOST_NAME.test(host)) throw new Error(`HOST needs an IP address or a host name, not ${JSON.stringify(host)}`)
  return host
}

export function flagOn(env: SetEnv, name: string): boolean {
  const flag = env[name]
  if (flag !== undefined && flag !== '1') throw new Error(`${name} is 1 or unset, not ${JSON.stringify(flag)}`)
  return flag === '1'
}

export function setOnly(env: NodeJS.ProcessEnv): SetEnv {
  return Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value !== ''))
}

export function envOf(processEnv: NodeJS.ProcessEnv): ServerEnv {
  const env = setOnly(processEnv)
  flagOn(env, 'WORKOUT_TEST')
  return {
    host: serveHost(env.HOST ?? DEFAULT_HOST),
    port: env.PORT === undefined ? DEFAULT_PORT : parsePort('PORT', env.PORT),
    db: dbPath(env),
    feedback: feedbackDeps(env),
    env,
  }
}
