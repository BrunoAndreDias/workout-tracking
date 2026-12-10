import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { USER_DEV_PORT } from '../server/userDevPort.ts'

const dirs: string[] = []
afterAll(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })))

const run = (script: string, args: string[], env: Record<string, string> = {}, folders: string[] = []) => {
  const cwd = mkdtempSync(join(tmpdir(), 'cli-args-test-'))
  dirs.push(cwd)
  folders.forEach((folder) => mkdirSync(join(cwd, folder)))
  const child = spawn(process.execPath, [resolve('scripts', script), ...args], { cwd, env: { ...process.env, APP_URL: '', WORKOUT_DB: '', E2E_PORT: '', ...env } })
  let stdout = ''
  let stderr = ''
  child.stdout.on('data', (d) => (stdout += d))
  child.stderr.on('data', (d) => (stderr += d))
  return new Promise<{ status: number | null; stdout: string; stderr: string; written: string[] }>((done, fail) => {
    child.once('error', fail)
    child.once('close', (status) => done({ status, stdout, stderr, written: readdirSync(cwd) }))
  })
}

describe.concurrent('perf.mjs flags', () => {
  it.each([
    [['--no-wrte'], "Unknown option '--no-wrte'"],
    [['--runs', 'abc'], '--runs needs a whole number of 1 or more, not "abc"'],
    [['--runs'], "Option '--runs <value>' argument missing"],
    [['--runs', '--no-write'], "Option '--runs' argument is ambiguous"],
    [['--weeks', '0'], '--weeks needs a whole number of 1 or more, not "0"'],
    [['--runs', '1.5'], '--runs needs a whole number of 1 or more, not "1.5"'],
  ])('refuses %j before it builds, measures or writes', async (args, message) => {
    const result = await run('perf.mjs', args)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(message)
    expect(result.stderr).toContain('Usage: node scripts/perf.mjs')
    expect(result.stdout).toBe('')
    expect(result.written).toEqual([])
  })
})

describe.concurrent('e2e.mjs on a running server', () => {
  it('refuses a flag instead of reading it as a script name', async () => {
    const result = await run('e2e.mjs', ['--crash'])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain("Unknown option '--crash'")
  })

  it('needs WORKOUT_DB with APP_URL', async () => {
    const result = await run('e2e.mjs', [], { APP_URL: 'http://127.0.0.1:5190/' })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('APP_URL needs WORKOUT_DB')
  })

  it("refuses the user's own dev server", async () => {
    const result = await run('e2e.mjs', [], { APP_URL: `http://127.0.0.1:${USER_DEV_PORT}/`, WORKOUT_DB: '/tmp/x.sqlite' })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(`port ${USER_DEV_PORT} is the user's own dev server`)
  })
})

describe.concurrent('the other CLIs', () => {
  it.each([
    ['ratchet.mjs', ['comments', '--int'], "Unknown option '--int'"],
    ['ratchet.mjs', ['types'], 'name one ratchet: comments or params'],
    ['check-file-tokens.ts', ['--al'], "Unknown option '--al'"],
    ['lint-boundaries.mjs', ['src', 'server'], 'one dir at most'],
  ])('%s refuses %j', async (script, args, message) => {
    const result = await run(script, args)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(message)
  })
})

describe.concurrent('the server CLIs', () => {
  it.each([
    ['testServer.mjs', ['--port', 'abc'], '--port needs a whole number from 1 to 65535, not "abc"'],
    ['testServer.mjs', ['--port', '0'], '--port needs a whole number from 1 to 65535, not "0"'],
    ['testServer.mjs', ['--port', '70000'], '--port needs a whole number from 1 to 65535, not "70000"'],
    ['testServer.mjs', ['--prot', '5190'], "Unknown option '--prot'"],
    ['show.mjs', ['--port', 'abc'], '--port needs a whole number from 1 to 65535, not "abc"'],
    ['show.mjs', ['--no-opn'], "Unknown option '--no-opn'"],
  ])('%s refuses %j before it starts a server', async (script, args, message) => {
    const home = mkdtempSync(join(tmpdir(), 'cli-args-home-'))
    dirs.push(home)
    const result = await run(script, args, { HOME: home })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(message)
    expect(result.stderr).toContain(`Usage: node scripts/${script}`)
    expect(result.stdout).toBe('')
    expect(result.written).toEqual([])
  })
})

describe.concurrent('e2e.mjs input', () => {
  it.each(['abc', '0', '1.5'])('refuses E2E_JOBS=%j', async (jobs) => {
    const result = await run('e2e.mjs', [], { E2E_JOBS: jobs })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(`E2E_JOBS needs a whole number of 1 or more, not ${JSON.stringify(jobs)}`)
  })

  it.each(['abc', '70000'])('refuses E2E_PORT=%j before it starts a server', async (port) => {
    const result = await run('e2e.mjs', [], { E2E_PORT: port })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(`E2E_PORT needs a whole number from 1 to 65535, not ${JSON.stringify(port)}`)
    expect(result.written).toEqual([])
  })

  it('refuses a name no script has, with the usage line', async () => {
    const result = await run('e2e.mjs', ['no-such-flow'], {}, ['e2e'])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('no e2e script matches no-such-flow')
    expect(result.stderr).toContain('Usage: node scripts/e2e.mjs')
  })
})
