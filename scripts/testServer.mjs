import { spawn } from 'node:child_process'
import { closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs, stripVTControlCharacters } from 'node:util'
import { USER_DEV_PORT } from '../server/userDevPort.ts'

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
    read: () => readFileSync(path, 'utf8'),
    failure: (message) => new Error(`${message}; ${path} says:\n${readFileSync(path, 'utf8')}`),
  }
}

function piped() {
  let text = ''
  return {
    stdio: ['pipe', 'inherit'],
    attach: (server) => server.stdout.on('data', (d) => (text += d.toString())),
    read: () => text,
    failure: (message) => new Error(message),
  }
}

export async function startTestServer({ cwd = process.cwd(), port, mode = 'vite', dir, detach = false, timeoutMs = 30_000, viteCacheDir } = {}) {
  const chosen = String(port ?? (await freePort()))
  if (Number(chosen) === USER_DEV_PORT) throw new Error(`refusing port ${USER_DEV_PORT}: it is the user's own dev server`)
  if (detach && !dir) throw new Error('a detached test server needs a dir for its database and log')
  if (dir) mkdirSync(dir, { recursive: true })
  const dbDir = dir ?? mkdtempSync(join(tmpdir(), 'workout-test-'))
  const env = { ...process.env, WORKOUT_TEST: '1', WORKOUT_DB: join(dbDir, 'workout.sqlite'), ...(viteCacheDir && { E2E_VITE_CACHE_DIR: viteCacheDir }) }
  const serve = mode === 'serve'
  const url = `http://127.0.0.1:${chosen}/`
  const [command, args, ready] = serve
    ? ['node', ['server/serve.ts'], 'Treino on']
    : [join(cwd, 'node_modules/.bin/vite'), ['--config', 'scripts/testVite.config.ts', '--port', chosen, '--strictPort', '--host', '127.0.0.1'], 'Local:']
  const output = detach ? logFile(join(dbDir, `${mode}.log`)) : piped()
  const server = spawn(command, args, { cwd, stdio: ['ignore', ...output.stdio], detached: true, env: serve ? { ...env, PORT: chosen, HOST: '127.0.0.1', NODE_NO_WARNINGS: '1' } : env })
  output.attach(server)
  const stop = () => {
    try { process.kill(-server.pid) } catch {}
    if (!dir) rmSync(dbDir, { recursive: true, force: true })
  }
  let timer
  let poll
  try {
    await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(output.failure(`${mode} in ${cwd} did not listen on port ${chosen} within ${timeoutMs} ms`)), timeoutMs)
      poll = setInterval(() => stripVTControlCharacters(output.read()).includes(ready) && resolve(), 100)
      server.on('error', (e) => reject(new Error(`could not start ${command}: ${e.message}`)))
      server.on('exit', (code) => reject(output.failure(`${mode} exited with ${code}; is port ${chosen} taken?`)))
    })
  } catch (e) {
    stop()
    throw e
  } finally {
    clearTimeout(timer)
    clearInterval(poll)
    server.removeAllListeners('exit')
  }
  if (detach) server.unref()
  return { url, env, pid: server.pid, stop }
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { port: { type: 'string' }, dir: { type: 'string' }, detach: { type: 'boolean', default: false } } })
  const dir = values.dir && resolve(values.dir)
  try {
    const server = await startTestServer({ port: values.port, dir, detach: values.detach })
    if (values.detach) {
      writeFileSync(join(dir, 'server.pid'), `${server.pid}\n`)
      writeFileSync(join(dir, 'server.port'), `${new URL(server.url).port}\n`)
      console.log(server.url)
      process.exit(0)
    }
    console.log(server.url)
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { server.stop(); process.exit(0) })
  } catch (e) {
    console.error(e.message)
    process.exit(1)
  }
}
