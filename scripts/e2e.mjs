import { spawn } from 'node:child_process'
import { mkdirSync, readdirSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { USER_DEV_PORT } from '../server/userDevPort.ts'
import { cliArgs, failUsage } from './cliArgs.ts'
import { startTestServer } from './testServer.mjs'

const USAGE = 'node scripts/e2e.mjs [name ...]   (APP_URL and WORKOUT_DB run every script on that server instead of starting one; SHOTS sets the screenshot folder)'
const { positionals: names } = cliArgs(USAGE, { options: {}, allowPositionals: true })
const { APP_URL, WORKOUT_DB, SHOTS = 'e2e/shots', E2E_PORT, E2E_JOBS } = process.env
if (APP_URL && !WORKOUT_DB) failUsage(USAGE, 'APP_URL needs WORKOUT_DB, the database of the server it names')
if (APP_URL && E2E_PORT) failUsage(USAGE, 'APP_URL names a running server, so E2E_PORT has nothing to start')
if (APP_URL && Number(new URL(APP_URL).port) === USER_DEV_PORT) failUsage(USAGE, `refusing ${APP_URL}: port ${USER_DEV_PORT} is the user's own dev server`)
const scripts = readdirSync('e2e')
  .filter((f) => f.endsWith('.mjs') && !f.startsWith('_'))
  .filter((f) => names.length === 0 || names.includes(f.replace(/\.mjs$/, '')))
if (scripts.length === 0) throw new Error(`no e2e script matches ${names.join(', ')}`)

const wanted = APP_URL || E2E_PORT ? 1 : Number(E2E_JOBS) || Math.min(4, Math.max(1, Math.floor(availableParallelism() / 2)))
const jobs = Math.min(wanted, scripts.length)

mkdirSync(SHOTS, { recursive: true })
const servers = []
const stopServers = () => servers.forEach((s) => s.stop())
process.on('exit', stopServers)
if (APP_URL) {
  servers.push({ url: APP_URL, env: { ...process.env, WORKOUT_TEST: '1' }, stop: () => {} })
} else {
  for (let i = 0; i < jobs; i++) {
    servers.push(await startTestServer({ port: i === 0 ? E2E_PORT : undefined, viteCacheDir: i === 0 ? undefined : `node_modules/.vite-e2e-${i}` }))
  }
}

function run(script, server) {
  const started = Date.now()
  const child = spawn('node', [`e2e/${script}`], { env: { ...server.env, APP_URL: server.url, SHOTS } })
  let output = ''
  child.stdout.on('data', (d) => (output += d))
  child.stderr.on('data', (d) => (output += d))
  return new Promise((resolve) =>
    child.on('close', (code) => {
      process.stdout.write(`\n== e2e/${script} (${((Date.now() - started) / 1000).toFixed(1)} s)\n${output}`)
      resolve(code === 0)
    }),
  )
}

const queue = [...scripts]
const failed = []
await Promise.all(
  servers.map(async (server) => {
    for (let script = queue.shift(); script; script = queue.shift()) {
      if (!(await run(script, server))) failed.push(script)
    }
  }),
)
stopServers()
if (failed.length) {
  console.error(`\ne2e failed: ${failed.join(', ')}`)
  process.exit(1)
}
console.log(`\ne2e passed: ${scripts.length} scripts on ${APP_URL ?? `${jobs} servers`}`)
