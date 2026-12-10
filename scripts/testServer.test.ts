import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { USER_DEV_PORT } from '../server/userDevPort.ts'
import { FAKE_ISSUE_URL, START_TIMEOUT_MS, startTestServer as start } from './testServer.mjs'
import type { TestServerOptions } from './testServer.mjs'

const startTestServer = (options: Partial<TestServerOptions>) => start({ cwd: process.cwd(), port: null, mode: 'vite', dir: null, detach: false, fakeGh: false, timeoutMs: START_TIMEOUT_MS, ...options })

const dirs: string[] = []
const tempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), 'test-server-test-'))
  dirs.push(dir)
  return dir
}
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }))
})

const fakeVite = (script: string) => {
  const cwd = tempDir()
  mkdirSync(join(cwd, 'node_modules/.bin'), { recursive: true })
  const bin = join(cwd, 'node_modules/.bin/vite')
  writeFileSync(bin, `#!/bin/sh\n${script}\n`)
  chmodSync(bin, 0o755)
  return cwd
}

const fakeNodeVite = (program: string) => {
  const cwd = fakeVite('exec node "$(dirname "$0")/../../fake.cjs" "$@"')
  writeFileSync(join(cwd, 'fake.cjs'), program)
  return cwd
}

const PORT_ARG = "const port = Number(process.argv[process.argv.indexOf('--port') + 1])"
const ANSWERS_AS = (db: string) => `require('node:http').createServer((req, res) => res.end(JSON.stringify({ db: ${db} }))).listen(port, '127.0.0.1')`

const otherServer = async () => {
  const other = createServer((_, res) => res.end(JSON.stringify({ db: '/somewhere/else.sqlite' })))
  await new Promise<void>((resolve) => other.listen(0, '127.0.0.1', resolve))
  const address = other.address()
  if (typeof address !== 'object' || address === null) throw new Error('the other server has no TCP port')
  return { port: String(address.port), close: () => other.close() }
}

const alive = (pid: number) => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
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

  it('resolves once the server answers on its port with its own database', async () => {
    const dir = tempDir()
    const server = await startTestServer({ cwd: fakeNodeVite(`${PORT_ARG}; setTimeout(() => { ${ANSWERS_AS('process.env.WORKOUT_DB')} }, 300)`), dir, detach: true })
    expect(server.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/)
    expect(server.env.WORKOUT_DB).toBe(join(dir, 'workout.sqlite'))
    expect(server.env.WORKOUT_TEST).toBe('1')
    expect(await (await fetch(`${server.url}api/test-server`)).json()).toEqual({ db: server.env.WORKOUT_DB })
    server.stop()
  })

  it('gives the server a fake gh only when asked, which prints an issue URL and records its arguments', async () => {
    vi.stubEnv('WORKOUT_FAKE_GH', '/usr/bin/gh')
    const cwd = fakeNodeVite(`${PORT_ARG}; ${ANSWERS_AS('process.env.WORKOUT_DB')}`)
    const plain = await startTestServer({ cwd, dir: tempDir(), detach: true })
    plain.stop()
    expect(plain.env).not.toHaveProperty('WORKOUT_FAKE_GH')

    const dir = join(tempDir(), "it's a run")
    const server = await startTestServer({ cwd, dir, detach: true, fakeGh: true })
    server.stop()
    const fakeGh = server.env.WORKOUT_FAKE_GH ?? ''
    expect(fakeGh.startsWith(dir)).toBe(true)
    const run = spawnSync(fakeGh, ['issue', 'create', '--title', 'Olá'], { encoding: 'utf8' })
    expect(run.stdout).toBe(`${FAKE_ISSUE_URL}\n`)
    expect(readFileSync(join(dir, 'gh-calls.log'), 'utf8')).toBe('issue\ncreate\n--title\nOlá\n')
  })

  it('is not ready on a banner alone', async () => {
    const dir = tempDir()
    await expect(startTestServer({ cwd: fakeVite("printf 'Local: ready\\n'; sleep 30"), dir, detach: true, timeoutMs: 1000 })).rejects.toThrow(/did not answer .* within 1000 ms[^]*Local: ready/)
  })

  it('takes no other server on its port for its own', async () => {
    const other = await otherServer()
    try {
      await expect(startTestServer({ port: other.port, cwd: fakeNodeVite(`console.log('port already in use'); setTimeout(() => process.exit(1), 500)`) })).rejects.toThrow(
        new RegExp(`port ${other.port}[^]*port already in use`),
      )
    } finally {
      other.close()
    }
  })

  it('moves to a new port when another process takes the one it picked', async () => {
    const program = `${PORT_ARG}
const fs = require('node:fs')
const marker = require('node:path').join(__dirname, 'first-port')
if (!fs.existsSync(marker)) {
  fs.writeFileSync(marker, String(port))
  const thief = require('node:child_process').spawn(process.execPath, ['-e', \`require('node:http').createServer((req, res) => res.end('{}')).listen(\${port}, '127.0.0.1', () => console.log('bound'))\`], { stdio: ['ignore', 'pipe', 'inherit'] })
  thief.stdout.once('data', () => process.exit(1))
} else {
  ${ANSWERS_AS('process.env.WORKOUT_DB')}
}`
    const cwd = fakeNodeVite(program)
    const server = await startTestServer({ cwd })
    try {
      expect(new URL(server.url).port).not.toBe(readFileSync(join(cwd, 'first-port'), 'utf8'))
    } finally {
      server.stop()
    }
  })

  it('stops once, however often it is told to', async () => {
    const server = await startTestServer({ cwd: fakeNodeVite(`${PORT_ARG}; ${ANSWERS_AS('process.env.WORKOUT_DB')}`) })
    const kill = vi.spyOn(process, 'kill')
    server.stop()
    expect(() => server.stop()).not.toThrow()
    expect(kill.mock.calls.filter(([pid]) => pid === -server.pid)).toHaveLength(1)
    await expect.poll(() => alive(server.pid)).toBe(false)
  })

  it('removes its database even when it cannot stop the server', async () => {
    const server = await startTestServer({ cwd: fakeNodeVite(`${PORT_ARG}; ${ANSWERS_AS('process.env.WORKOUT_DB')}`) })
    const dbDir = join(server.env.WORKOUT_DB, '..')
    const kill = vi.spyOn(process, 'kill').mockImplementationOnce(() => {
      throw Object.assign(new Error('operation not permitted'), { code: 'EPERM' })
    })
    try {
      expect(() => server.stop()).toThrow('operation not permitted')
      expect(existsSync(dbDir)).toBe(false)
    } finally {
      kill.mockRestore()
      process.kill(-server.pid)
    }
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
