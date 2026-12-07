import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import { parseArgs } from 'node:util'
import { dbPath } from '../server/storeApi.ts'
import { startTestServer } from './testServer.mjs'

export async function copyDatabase(from, to) {
  const source = new DatabaseSync(from, { readOnly: true })
  try {
    await backup(source, to)
  } finally {
    source.close()
  }
}

export async function showApp({ from, dir, port, open = true }) {
  mkdirSync(dir, { recursive: true })
  if (existsSync(from)) await copyDatabase(from, join(dir, 'workout.sqlite'))
  const server = await startTestServer({ port, dir, detach: true })
  writeFileSync(join(dir, 'server.pid'), `${server.pid}\n`)
  writeFileSync(join(dir, 'server.port'), `${new URL(server.url).port}\n`)
  const url = `${server.url}#treino`
  if (open && process.platform === 'darwin') execFileSync('open', [url])
  return url
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { port: { type: 'string' }, 'no-open': { type: 'boolean', default: false } } })
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15)
  const dir = resolve('e2e/shots/show', stamp)
  try {
    const url = await showApp({ from: dbPath({}), dir, port: values.port, open: !values['no-open'] })
    console.log(`RUN_DIR=${dir}\nAPP_URL=${url}`)
    process.exit(0)
  } catch (e) {
    console.error(e.message)
    process.exit(1)
  }
}
