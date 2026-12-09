import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { cliArgs, failUsage } from './cliArgs.ts'

const USAGE = 'node scripts/ratchet.mjs <comments|params> [--init]'
const RATCHETS = {
  comments: { path: 'lint/comment-baseline.json', rule: 'no-comments', count: /^comments=(\d+) allowed=(\d+)/, fix: 'Delete these comments instead' },
  params: { path: 'lint/params-baseline.json', rule: 'required-params', count: /^optional=(\d+) allowed=(\d+)/, fix: 'Make these parameters required instead' },
}
const { values, positionals } = cliArgs(USAGE, { allowPositionals: true, options: { init: { type: 'boolean', default: false } } })
if (positionals.length !== 1 || !Object.hasOwn(RATCHETS, positionals[0])) failUsage(USAGE, 'name one ratchet: comments or params')
const { path: PATH, rule, count: COUNT, fix } = RATCHETS[positionals[0]]
const init = values.init
const baseline = init ? {} : JSON.parse(readFileSync(PATH, 'utf8'))
if (init) writeFileSync(PATH, '{}\n')

let out
try {
  out = execFileSync('npx', ['oxlint', '-f', 'json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
} catch (e) {
  if (!e.stdout) throw e
  out = e.stdout
}
const counts = {}
for (const d of JSON.parse(out).diagnostics) {
  const m = d.code?.includes(rule) && d.message.match(COUNT)
  if (m) counts[d.filename] = Number(m[1])
}

const next = {}
const raised = []
for (const [file, count] of Object.entries(counts)) {
  if (!init && count > (baseline[file] ?? 0)) raised.push(`${file}: ${count} > ${baseline[file] ?? 0}`)
  else if (count > 0) next[file] = count
}
for (const [file, count] of Object.entries(baseline)) if (!(file in counts) && existsSync(file)) next[file] = count
if (raised.length) {
  console.error(`The ratchet only goes down. ${fix}:\n${raised.join('\n')}`)
  process.exit(1)
}
const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)))
writeFileSync(PATH, `${JSON.stringify(sorted, null, 2)}\n`)
const total = Object.values(sorted).reduce((a, b) => a + b, 0)
console.log(`${PATH}: ${Object.keys(sorted).length} files, ${total} allowed.`)
