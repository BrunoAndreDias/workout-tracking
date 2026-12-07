const DEFAULT_PORT = 4173

export function parsePort(label: string, text: string): number {
  const port = Number(text)
  if (text.trim() === '' || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`${label} needs a whole number from 1 to 65535, not ${JSON.stringify(text)}`)
  return port
}

export function servePort(env: NodeJS.ProcessEnv): number {
  return env.PORT === undefined ? DEFAULT_PORT : parsePort('PORT', env.PORT)
}
