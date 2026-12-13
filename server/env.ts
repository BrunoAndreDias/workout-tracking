import { parsePort } from './port.ts'

const DEFAULT_HOST = '127.0.0.1'
const DEFAULT_PORT = 4173

type Env = {
  readonly text: (name: string) => string | undefined
  readonly port: (name: string, fallback: number) => number
}

export function envOf(env: NodeJS.ProcessEnv): Env {
  const text = (name: string) => (env[name] === '' ? undefined : env[name])
  const port = (name: string, fallback: number) => {
    const value = text(name)
    return value === undefined ? fallback : parsePort(name, value)
  }
  return { text, port }
}

export function serveAddress(env: NodeJS.ProcessEnv): { readonly host: string; readonly port: number } {
  const read = envOf(env)
  return { host: read.text('HOST') ?? DEFAULT_HOST, port: read.port('PORT', DEFAULT_PORT) }
}
