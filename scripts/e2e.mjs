import { spawn } from 'node:child_process'
import { mkdirSync, readdirSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { startTestServer } from './testServer.mjs'

const names = process.argv.slice(2)
const scripts = readdirSync('e2e')
  .filter((f) => f.endsWith('.mjs') && !f.startsWith('_'))
  .filter((f) => names.length === 0 || names.includes(f.replace(/\.mjs$/, '')))
if (scripts.length === 0) throw new Error(`no e2e script matches ${names.join(', ')}`)

const wanted = process.env.E2E_PORT ? 1 : Number(process.env.E2E_JOBS) || Math.min(4, Math.max(1, Math.floor(availableParallelism() / 2)))
const jobs = Math.min(wanted, scripts.length)

mkdirSync('e2e/shots', { recursive: true })
const servers = []
const stopServers = () => servers.forEach((s) => s.stop())
process.on('exit', stopServers)
for (let i = 0; i < jobs; i++) {
  servers.push(await startTestServer({ port: i === 0 ? process.env.E2E_PORT : undefined, viteCacheDir: i === 0 ? undefined : `node_modules/.vite-e2e-${i}` }))
}

function run(script, server) {
  const started = Date.now()
  const child = spawn('node', [`e2e/${script}`], { env: { ...server.env, APP_URL: server.url } })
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
console.log(`\ne2e passed: ${scripts.length} scripts on ${jobs} servers`)
