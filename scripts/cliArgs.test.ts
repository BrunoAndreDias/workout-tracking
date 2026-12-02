import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { USER_DEV_PORT } from '../server/userDevPort.ts'

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })))

const run = (script: string, args: string[], env: Record<string, string> = {}) => {
  const cwd = mkdtempSync(join(tmpdir(), 'cli-args-test-'))
  dirs.push(cwd)
  const result = spawnSync(process.execPath, [resolve('scripts', script), ...args], { cwd, encoding: 'utf8', env: { ...process.env, APP_URL: '', WORKOUT_DB: '', E2E_PORT: '', ...env } })
  return { ...result, written: readdirSync(cwd) }
}

describe('perf.mjs flags', () => {
  it.each([
    [['--no-wrte'], "Unknown option '--no-wrte'"],
    [['--runs', 'abc'], '--runs needs a whole number of 1 or more, not "abc"'],
    [['--runs'], "Option '--runs <value>' argument missing"],
    [['--runs', '--no-write'], "Option '--runs' argument is ambiguous"],
    [['--weeks', '0'], '--weeks needs a whole number of 1 or more, not "0"'],
    [['--runs', '1.5'], '--runs needs a whole number of 1 or more, not "1.5"'],
  ])('refuses %j before it builds, measures or writes', (args, message) => {
    const result = run('perf.mjs', args)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(message)
    expect(result.stderr).toContain('Usage: node scripts/perf.mjs')
    expect(result.stdout).toBe('')
    expect(result.written).toEqual([])
  })
})

describe('e2e.mjs on a running server', () => {
  it('refuses a flag instead of reading it as a script name', () => {
    const result = run('e2e.mjs', ['--crash'])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain("Unknown option '--crash'")
  })

  it('needs WORKOUT_DB with APP_URL', () => {
    const result = run('e2e.mjs', [], { APP_URL: 'http://127.0.0.1:5190/' })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('APP_URL needs WORKOUT_DB')
  })

  it("refuses the user's own dev server", () => {
    const result = run('e2e.mjs', [], { APP_URL: `http://127.0.0.1:${USER_DEV_PORT}/`, WORKOUT_DB: '/tmp/x.sqlite' })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(`port ${USER_DEV_PORT} is the user's own dev server`)
  })
})

describe('the other CLIs', () => {
  it.each([
    ['comment-ratchet.mjs', ['--int'], "Unknown option '--int'"],
    ['check-file-tokens.ts', ['--al'], "Unknown option '--al'"],
    ['lint-boundaries.mjs', ['src', 'server'], 'one dir at most'],
  ])('%s refuses %j', (script, args, message) => {
    const result = run(script, args)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(message)
  })
})
