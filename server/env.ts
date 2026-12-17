import { isIP } from 'node:net'
import { feedbackDeps } from './feedback.ts'
import type { FeedbackDeps } from './feedback.ts'
import { parsePort } from './port.ts'
import { dbPath } from './storeApi.ts'

const DEFAULT_HOST = '127.0.0.1'
const DEFAULT_PORT = 4173
const HOST_NAME = /^[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)*$/

export type ServerConfig = {
  readonly test: boolean
  readonly db: string
  readonly feedback: FeedbackDeps
}

type ServeConfig = ServerConfig & {
  readonly host: string
  readonly port: number
}

export function withoutEmpty(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value !== ''))
}

function serveHost(host: string | undefined): string {
  if (host === undefined) return DEFAULT_HOST
  if (isIP(host) === 0 && !HOST_NAME.test(host)) throw new Error(`HOST needs an IP address or a host name, not ${JSON.stringify(host)}`)
  return host
}

export function testMode(raw: NodeJS.ProcessEnv): boolean {
  const { WORKOUT_TEST: flag } = withoutEmpty(raw)
  if (flag !== undefined && flag !== '1') throw new Error(`WORKOUT_TEST is 1 or unset, not ${JSON.stringify(flag)}`)
  return flag === '1'
}

export function serverConfig(raw: NodeJS.ProcessEnv): ServerConfig {
  const env = withoutEmpty(raw)
  const test = testMode(env)
  return { test, db: dbPath({ test, db: env.WORKOUT_DB }), feedback: feedbackDeps({ test, fakeGh: env.WORKOUT_FAKE_GH, githubToken: env.WORKOUT_GITHUB_TOKEN, githubRepo: env.WORKOUT_GITHUB_REPO }) }
}

export function envOf(raw: NodeJS.ProcessEnv): ServeConfig {
  const env = withoutEmpty(raw)
  return {
    ...serverConfig(env),
    host: serveHost(env.HOST),
    port: env.PORT === undefined ? DEFAULT_PORT : parsePort('PORT', env.PORT),
  }
}
