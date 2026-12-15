import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import { serverConfig } from '../server/env.ts'
import { cliArgs, optionalPort } from './cliArgs.ts'
import { START_TIMEOUT_MS, startTestServer } from './testServer.mjs'

export async function copyDatabase(from, to) {
  const source = new DatabaseSync(from, { readOnly: true })
  try {
    await backup(source, to)
  } finally {
    source.close()
  }
}

export async function showApp({ from, dir, port, open }) {
  mkdirSync(dir, { recursive: true })
  if (existsSync(from)) await copyDatabase(from, join(dir, 'workout.sqlite'))
  const server = await startTestServer({ cwd: process.cwd(), port, mode: 'vite', dir, detach: true, fakeGh: false, timeoutMs: START_TIMEOUT_MS })
  writeFileSync(join(dir, 'server.pid'), `${server.pid}\n`)
  writeFileSync(join(dir, 'server.port'), `${new URL(server.url).port}\n`)
  const url = `${server.url}#treino`
  if (open && process.platform === 'darwin') execFileSync('open', [url])
  return url
}

if (import.meta.main) {
  const USAGE = 'node scripts/show.mjs [--port <n>] [--no-open]'
  const { values } = cliArgs(USAGE, { options: { port: { type: 'string' }, 'no-open': { type: 'boolean', default: false } } })
  const port = optionalPort(USAGE, '--port', values.port)
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15)
  const dir = resolve('e2e/shots/show', stamp)
  try {
    const url = await showApp({ from: serverConfig(process.env).db, dir, port, open: !values['no-open'] })
    console.log(`RUN_DIR=${dir}\nAPP_URL=${url}`)
    process.exit(0)
  } catch (e) {
    console.error('show failed:', e)
    process.exit(1)
  }
}
