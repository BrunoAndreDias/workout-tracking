import * as fs from 'node:fs'
import * as path from 'node:path'
import * as sandcastle from '@ai-hero/sandcastle'
import type { ClaudeCodeOptions } from '@ai-hero/sandcastle'

export const MODEL = 'claude-opus-5-5'

export const FINDING_MARKER = '<!-- factory:finding -->'

export const outputDir = (): string => process.env.OUTPUT_DIR ?? '/tmp'

export const FAILURE_REASON = 'failure_reason.txt'

const MAX_REASON_CHARS = 2000

export const writeFailureReason = (reason: string): void => {
  const text = reason.length > MAX_REASON_CHARS ? `${reason.slice(0, MAX_REASON_CHARS)}…` : reason
  fs.mkdirSync(outputDir(), { recursive: true })
  fs.writeFileSync(path.join(outputDir(), FAILURE_REASON), `${text.trim()}\n`)
}

export const fail = (reason: string): never => {
  console.error(`FAILED: ${reason}`)
  writeFailureReason(reason)
  process.exit(1)
}

export const failureMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error))

export async function withFailureReason<T>(what: string, body: () => Promise<T>): Promise<T> {
  try {
    return await body()
  } catch (error) {
    return fail(`${what}: ${failureMessage(error)}`)
  }
}

export const required = (name: string): string => {
  const value = process.env[name]
  if (!value) return fail(`Missing required env var: ${name}`)
  return value
}

export const writeJson = (filename: string, value: unknown): void => {
  fs.mkdirSync(outputDir(), { recursive: true })
  fs.writeFileSync(path.join(outputDir(), filename), JSON.stringify(value, null, 2))
}

export const SUBAGENT_CAP = {
  CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS: '4',
  CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH: '1',
}

export const claudeAgent = (effort: ClaudeCodeOptions['effort'] = 'medium', env: Record<string, string> = {}) =>
  sandcastle.claudeCode(MODEL, {
    effort,
    env: { ...SUBAGENT_CAP, ...env, CLAUDE_CODE_OAUTH_TOKEN: required('CLAUDE_CODE_OAUTH_TOKEN') },
  })
