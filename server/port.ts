const DEFAULT_PORT = 4173

export function servePort(env: NodeJS.ProcessEnv): number {
  const text = env.PORT
  if (text === undefined) return DEFAULT_PORT
  const port = Number(text)
  if (text.trim() === '' || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`PORT needs a whole number from 1 to 65535, not ${JSON.stringify(text)}`)
  return port
}
