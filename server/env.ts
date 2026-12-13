type Env = NodeJS.ProcessEnv

export function envOf(env: Env): Env {
  return Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value !== ''))
}

export function serveHost(env: Env): string {
  const host = env.HOST ?? '127.0.0.1'
  if (/\s/.test(host)) throw new Error(`HOST needs an address or a name without spaces, not ${JSON.stringify(host)}`)
  return host
}
