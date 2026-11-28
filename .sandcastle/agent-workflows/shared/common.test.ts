import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { claudeAgent, FAILURE_REASON, withFailureReason, writeFailureReason } from './common.ts'

let dir = ''
const reason = () => fs.readFileSync(path.join(dir, FAILURE_REASON), 'utf8')

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-'))
  vi.stubEnv('OUTPUT_DIR', dir)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  fs.rmSync(dir, { recursive: true, force: true })
})

describe('failure reasons', () => {
  it('writes the reason where the workflow reads it, cut to a comment-sized length', () => {
    writeFailureReason('x'.repeat(5000))

    expect(reason()).toHaveLength(2002)
    expect(reason().endsWith('…\n')).toBe(true)
  })

  it('names what failed and why before exiting non-zero', async () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code: number) => {
      throw new Error(`exit ${code}`)
    }) as typeof process.exit)
    vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(
      withFailureReason('The implementer run failed', async () => {
        throw new Error('the agent timed out')
      }),
    ).rejects.toThrow('exit 1')

    expect(exit).toHaveBeenCalledWith(1)
    expect(reason()).toBe('The implementer run failed: the agent timed out\n')
  })

  it('passes a result through when nothing fails', async () => {
    expect(await withFailureReason('x', async () => 42)).toBe(42)
  })
})

describe('the Claude Code agent', () => {
  it('caps subagents at four, one level deep, unless a caller overrides it', () => {
    vi.stubEnv('CLAUDE_CODE_OAUTH_TOKEN', 'token')

    expect(claudeAgent().env).toEqual({
      CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS: '4',
      CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH: '1',
      CLAUDE_CODE_OAUTH_TOKEN: 'token',
    })
    expect(claudeAgent('high', { CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS: '2' }).env.CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS).toBe('2')
  })
})
