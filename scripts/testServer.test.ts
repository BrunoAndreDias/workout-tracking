import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { USER_DEV_PORT } from '../server/userDevPort.ts'
import { startTestServer } from './testServer.mjs'

const dirs: string[] = []
const tempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), 'test-server-test-'))
  dirs.push(dir)
  return dir
}
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })))

const fakeVite = (script: string) => {
  const cwd = tempDir()
  mkdirSync(join(cwd, 'node_modules/.bin'), { recursive: true })
  const bin = join(cwd, 'node_modules/.bin/vite')
  writeFileSync(bin, `#!/bin/sh\n${script}\n`)
  chmodSync(bin, 0o755)
  return cwd
}

const cli = (...args: string[]) => spawnSync(process.execPath, ['scripts/testServer.mjs', ...args], { encoding: 'utf8' })

describe('startTestServer', () => {
  it.each([USER_DEV_PORT, String(USER_DEV_PORT), `0${USER_DEV_PORT}`])("refuses the user's port given as %j", async (port) => {
    await expect(startTestServer({ port, cwd: fakeVite('exit 1') })).rejects.toThrow(`refusing port ${USER_DEV_PORT}`)
  })

  it('needs a dir to detach', async () => {
    await expect(startTestServer({ detach: true, cwd: fakeVite('exit 1') })).rejects.toThrow('needs a dir')
  })

  it('rejects with the command it could not start when vite is missing', async () => {
    await expect(startTestServer({ cwd: tempDir() })).rejects.toThrow(/could not start .*node_modules\/\.bin\/vite/)
  })

  it("puts vite's log in the error when a detached server exits during startup", async () => {
    const dir = tempDir()
    await expect(startTestServer({ cwd: fakeVite('echo "port is in use"; exit 1'), dir, detach: true })).rejects.toThrow(/port is in use/)
  })

  it('resolves once vite prints its ready line, ANSI codes and all', async () => {
    const dir = tempDir()
    const server = await startTestServer({ cwd: fakeVite("printf '\\033[32mLocal:\\033[0m ready\\n'; sleep 30"), dir, detach: true })
    expect(server.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/)
    expect(server.env.WORKOUT_DB).toBe(join(dir, 'workout.sqlite'))
    expect(server.env.WORKOUT_TEST).toBe('1')
    server.stop()
  })
})

describe('testServer.mjs CLI', () => {
  it("refuses the user's port and exits 1", () => {
    const run = cli('--port', String(USER_DEV_PORT), '--dir', tempDir(), '--detach')
    expect(run.status).toBe(1)
    expect(run.stderr).toContain(`refusing port ${USER_DEV_PORT}`)
  })

  it('exits 1 when --detach has no --dir', () => {
    const run = cli('--detach')
    expect(run.status).toBe(1)
    expect(run.stderr).toContain('needs a dir')
  })
})

describe('a serve-mode test server', () => {
  it('empties its stores on DELETE /api/stores, as the vite mode does', async () => {
    const server = await startTestServer({ mode: 'serve', dir: tempDir() })
    try {
      const plans = `${server.url}api/stores/${encodeURIComponent('workout-tracking:workout-plans')}`
      expect((await fetch(plans, { method: 'PUT', body: JSON.stringify({ doc: '"mon"', baseRev: null }) })).status).toBe(200)
      expect((await fetch(`${server.url}api/stores`, { method: 'DELETE' })).status).toBe(200)
      expect(await (await fetch(`${server.url}api/stores`)).json()).toEqual({})
    } finally {
      server.stop()
    }
  })
})
