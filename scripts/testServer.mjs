import { execFileSync, spawn } from 'node:child_process'
import { closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { USER_DEV_PORT } from '../server/userDevPort.ts'
import { cliArgs, optionalPort } from './cliArgs.ts'

const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, () => {
      const { port } = probe.address()
      probe.close(() => resolve(String(port)))
    })
  })

function logFile(path) {
  const fd = openSync(path, 'w')
  return {
    stdio: [fd, fd],
    attach: () => closeSync(fd),
    failure: (message) => new Error(`${message}; ${path} says:\n${readFileSync(path, 'utf8')}`),
  }
}

function piped() {
  let text = ''
  return {
    stdio: ['pipe', 'inherit'],
    attach: (server) => server.stdout.on('data', (d) => (text += d.toString())),
    failure: (message) => new Error(`${message}; it printed:\n${text}`),
  }
}

const PORT_RETRIES = 2

class PortTaken extends Error {}

const portTaken = (port) =>
  new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', (e) => (e.code === 'EADDRINUSE' ? resolve(true) : reject(e)))
    probe.listen(Number(port), '127.0.0.1', () => probe.close(() => resolve(false)))
  })

async function answersWith(url, db) {
  try {
    const reply = await fetch(`${url}api/test-server`, { signal: AbortSignal.timeout(1000) })
    return reply.ok && (await reply.json()).db === db
  } catch {
    return false
  }
}

function killGroup(pid) {
  if (pid === undefined) return
  try {
    process.kill(-pid)
  } catch (e) {
    if (e.code !== 'ESRCH') throw e
  }
}

export const FAKE_ISSUE_URL = 'https://github.com/example/treino/issues/1'

function writeFakeGh(dbDir) {
  const path = join(dbDir, 'fake-gh')
  writeFileSync(path, `#!/bin/sh\nprintf '%s\\n' "$@" >> "$(dirname "$0")/gh-calls.log"\necho '${FAKE_ISSUE_URL}'\n`, { mode: 0o755 })
  return path
}

const testEnv = (dbDir, fakeGh) => {
  const { WORKOUT_FAKE_GH: _, ...env } = process.env
  return { ...env, WORKOUT_TEST: '1', WORKOUT_DB: join(dbDir, 'workout.sqlite'), ...(fakeGh ? { WORKOUT_FAKE_GH: writeFakeGh(dbDir) } : {}) }
}

const viteBin = (cwd) => join(cwd, 'node_modules/.bin/vite')

const TEST_CONFIG = ['--config', 'scripts/testVite.config.ts']

export function prebundleTestDeps(cwd) {
  const dbDir = mkdtempSync(join(tmpdir(), 'workout-test-'))
  try {
    execFileSync(viteBin(cwd), ['optimize', ...TEST_CONFIG, '--logLevel', 'error'], { cwd, stdio: ['ignore', 'ignore', 'inherit'], env: testEnv(dbDir, false) })
  } finally {
    rmSync(dbDir, { recursive: true, force: true })
  }
}

async function launch({ cwd, chosen, mode, env, dbDir, detach, timeoutMs }) {
  const serve = mode === 'serve'
  const url = `http://127.0.0.1:${chosen}/`
  const [command, args] = serve
    ? ['node', ['server/serve.ts']]
    : [viteBin(cwd), [...TEST_CONFIG, '--port', chosen, '--strictPort', '--host', '127.0.0.1']]
  const output = detach ? logFile(join(dbDir, `${mode}.log`)) : piped()
  const server = spawn(command, args, { cwd, stdio: ['ignore', ...output.stdio], detached: true, env: serve ? { ...env, PORT: chosen, HOST: '127.0.0.1', NODE_NO_WARNINGS: '1' } : env })
  output.attach(server)
  let exitCode
  let spawnError
  server.once('exit', (code) => (exitCode = code))
  server.once('error', (e) => (spawnError = e))
  const deadline = Date.now() + timeoutMs
  try {
    for (;;) {
      if (spawnError) throw new Error(`could not start ${command}: ${spawnError.message}`)
      if (exitCode !== undefined) {
        if (await portTaken(chosen)) throw new PortTaken(output.failure(`${mode} exited with ${exitCode}: another process took port ${chosen}`).message)
        throw output.failure(`${mode} exited with ${exitCode} before it answered on port ${chosen}`)
      }
      if (await answersWith(url, env.WORKOUT_DB)) break
      if (Date.now() > deadline) throw output.failure(`${mode} in ${cwd} did not answer on port ${chosen} within ${timeoutMs} ms`)
      await delay(100)
    }
  } catch (e) {
    try {
      killGroup(server.pid)
    } catch (killError) {
      throw new AggregateError([e, killError], `${e.message}; and could not stop it: ${killError.message}`)
    }
    throw e
  }
  if (detach) server.unref()
  return { url, server }
}

export const START_TIMEOUT_MS = 30_000

export async function startTestServer({ cwd, port, mode, dir, detach, fakeGh, timeoutMs }) {
  if (port !== null && Number(port) === USER_DEV_PORT) throw new Error(`refusing port ${USER_DEV_PORT}: it is the user's own dev server`)
  if (detach && !dir) throw new Error('a detached test server needs a dir for its database and log')
  if (dir) mkdirSync(dir, { recursive: true })
  const dbDir = dir ?? mkdtempSync(join(tmpdir(), 'workout-test-'))
  const removeDb = () => !dir && rmSync(dbDir, { recursive: true, force: true })
  const env = testEnv(dbDir, fakeGh)
  for (let attempt = 0; ; attempt++) {
    const chosen = String(port ?? (await freePort()))
    try {
      if (Number(chosen) === USER_DEV_PORT) throw new PortTaken(`refusing port ${USER_DEV_PORT}: it is the user's own dev server`)
      const { url, server } = await launch({ cwd, chosen, mode, env, dbDir, detach, timeoutMs })
      let stopped = false
      const stop = () => {
        if (stopped) return
        stopped = true
        try {
          killGroup(server.pid)
        } finally {
          removeDb()
        }
      }
      return { url, env, pid: server.pid, stop }
    } catch (e) {
      if (!(e instanceof PortTaken) || port !== null || attempt === PORT_RETRIES) {
        removeDb()
        throw e
      }
    }
  }
}

if (import.meta.main) {
  const USAGE = 'node scripts/testServer.mjs [--port <n>] [--dir <run dir>] [--detach] [--fake-gh]'
  const { values } = cliArgs(USAGE, { options: { port: { type: 'string' }, dir: { type: 'string' }, detach: { type: 'boolean', default: false }, 'fake-gh': { type: 'boolean', default: false } } })
  const port = optionalPort(USAGE, '--port', values.port)
  const dir = values.dir === undefined ? null : resolve(values.dir)
  try {
    const server = await startTestServer({ cwd: process.cwd(), port, mode: 'vite', dir, detach: values.detach, fakeGh: values['fake-gh'], timeoutMs: START_TIMEOUT_MS })
    if (values.detach) {
      writeFileSync(join(dir, 'server.pid'), `${server.pid}\n`)
      writeFileSync(join(dir, 'server.port'), `${new URL(server.url).port}\n`)
      console.log(server.url)
      process.exit(0)
    }
    console.log(server.url)
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { server.stop(); process.exit(0) })
  } catch (e) {
    console.error('testServer failed:', e)
    process.exit(1)
  }
}
