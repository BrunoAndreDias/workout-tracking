export function parsePort(label: string, text: string): number {
  const port = Number(text)
  if (text.trim() === '' || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`${label} needs a whole number from 1 to 65535, not ${JSON.stringify(text)}`)
  return port
}
