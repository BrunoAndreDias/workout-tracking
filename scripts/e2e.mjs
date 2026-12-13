import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { envOf } from '../server/env.ts'
import { cliArgs, failUsage, optionalPort, positiveInteger } from './cliArgs.ts'
import { prebundleTestDeps, START_TIMEOUT_MS, startTestServer } from './testServer.mjs'
import { shotsDir } from './shotsDir.mjs'
import { assertTestServer } from './testServerIdentity.mjs'

const USAGE = 'node scripts/e2e.mjs [name ...]   (APP_URL and WORKOUT_DB run every script on that server instead of starting one; SHOTS sets the screenshot folder; E2E_VERBOSE=1 prints the output of scripts that pass too)'
const { positionals: names } = cliArgs(USAGE, { options: {}, allowPositionals: true })
const env = envOf(process.env)
const { APP_URL, WORKOUT_DB, E2E_PORT, E2E_JOBS, E2E_VERBOSE } = env
const SHOTS = shotsDir(env)
if (APP_URL && !WORKOUT_DB) failUsage(USAGE, 'APP_URL needs WORKOUT_DB, the database of the server it names')
if (APP_URL && E2E_PORT) failUsage(USAGE, 'APP_URL names a running server, so E2E_PORT has nothing to start')
if (APP_URL) await assertTestServer(APP_URL, WORKOUT_DB).catch((e) => failUsage(USAGE, e.message))
const portAsked = optionalPort(USAGE, 'E2E_PORT', E2E_PORT)
const jobsAsked = E2E_JOBS ? positiveInteger(USAGE, 'E2E_JOBS', E2E_JOBS) : undefined
const scripts = readdirSync('e2e')
  .filter((f) => f.endsWith('.mjs') && !f.startsWith('_'))
  .filter((f) => names.length === 0 || names.includes(f.replace(/\.mjs$/, '')))
if (scripts.length === 0) failUsage(USAGE, `no e2e script matches ${names.join(', ')}`)

const DURATIONS = 'e2e/.cache/durations.json'
const lastDurations = existsSync(DURATIONS) ? JSON.parse(readFileSync(DURATIONS, 'utf8')) : {}
const expected = (script) => lastDurations[script] ?? Infinity
scripts.sort((a, b) => expected(b) - expected(a))

const wanted = APP_URL || portAsked ? 1 : jobsAsked ?? Math.min(6, Math.max(1, Math.floor(availableParallelism() / 2)))
const jobs = Math.min(wanted, scripts.length)

mkdirSync(SHOTS, { recursive: true })
const servers = []
const stopServers = () => servers.forEach((s) => s.stop())
process.on('exit', stopServers)
if (!APP_URL) prebundleTestDeps(process.cwd())
const startServer = async (i) => {
  const server = APP_URL
    ? { url: APP_URL, env: { ...env, WORKOUT_TEST: '1' }, stop: () => {} }
    : await startTestServer({ cwd: process.cwd(), port: i === 0 ? portAsked : null, mode: 'vite', dir: null, detach: false, fakeGh: false, timeoutMs: START_TIMEOUT_MS })
  servers.push(server)
  return server
}

function run(script, server) {
  const started = Date.now()
  const child = spawn('node', [`e2e/${script}`], { env: { ...server.env, APP_URL: server.url, SHOTS } })
  let output = ''
  child.stdout.on('data', (d) => (output += d))
  child.stderr.on('data', (d) => (output += d))
  return new Promise((resolve) =>
    child.on('close', (code) => {
      durations[script] = (Date.now() - started) / 1000
      if (code !== 0 || E2E_VERBOSE === '1') process.stdout.write(`\n== e2e/${script} (${durations[script].toFixed(1)} s)\n${output}`)
      resolve(code === 0)
    }),
  )
}

const durations = {}
const queue = [...scripts]
const failed = []
await Promise.all(
  Array.from({ length: jobs }, async (_, i) => {
    const server = await startServer(i)
    for (let script = queue.shift(); script; script = queue.shift()) {
      if (!(await run(script, server))) failed.push(script)
    }
  }),
)
stopServers()
mkdirSync('e2e/.cache', { recursive: true })
writeFileSync(DURATIONS, JSON.stringify({ ...lastDurations, ...durations }, null, 2))
if (failed.length) {
  console.error(`\ne2e failed: ${failed.join(', ')}`)
  process.exit(1)
}
console.log(`\ne2e passed: ${scripts.length} scripts on ${APP_URL ?? `${jobs} servers`}`)
