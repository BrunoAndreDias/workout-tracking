import { parseArgs, type ParseArgsConfig } from 'node:util'

type CliConfig = Omit<ParseArgsConfig, 'args' | 'strict'>

export function failUsage(usage: string, message: string): never {
  console.error(`${message}\nUsage: ${usage}`)
  process.exit(1)
}

export function cliArgs<T extends CliConfig>(usage: string, config: T): ReturnType<typeof parseArgs<T & { strict: true }>> {
  try {
    return parseArgs({ ...config, strict: true })
  } catch (e) {
    return failUsage(usage, e instanceof Error ? e.message : String(e))
  }
}

export function positiveInteger(usage: string, name: string, text: string): number {
  const n = Number(text)
  if (!Number.isInteger(n) || n < 1) failUsage(usage, `--${name} needs a whole number of 1 or more, not ${JSON.stringify(text)}`)
  return n
}
