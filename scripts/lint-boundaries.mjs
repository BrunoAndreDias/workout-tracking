import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { cliArgs, failUsage } from './cliArgs.ts'

const USAGE = 'node scripts/lint-boundaries.mjs [dir]'
const { positionals } = cliArgs(USAGE, { options: {}, allowPositionals: true })
if (positionals.length > 1) failUsage(USAGE, `one dir at most, not ${positionals.join(' ')}`)
const root = positionals[0] ?? 'src'
const KNOWN = '.dependency-cruiser-known-violations.json'
const args = [root, '--output-type', 'json', '--cache', 'node_modules/.cache/dependency-cruiser', '--cache-strategy', 'content']
if (existsSync(KNOWN)) args.push('--ignore-known', KNOWN)

const run = spawnSync('node_modules/.bin/depcruise', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
if (run.status !== 0 || !run.stdout) {
  console.error(run.stderr || run.error?.message || 'depcruise failed')
  process.exit(1)
}

const { summary } = JSON.parse(run.stdout)
if (summary.totalCruised === 0) {
  console.error(`dependency-cruiser read 0 files under ${root}. Check that the installed \`typescript\` is 6.x or 7.1+ (7.0 is unsupported).`)
  process.exit(1)
}

const why = new Map(createRequire(import.meta.url)('../.dependency-cruiser.cjs').forbidden.map((rule) => [rule.name, rule.comment]))
const errors = summary.violations.filter((v) => v.rule.severity === 'error')
for (const v of errors) console.error(`error ${v.rule.name}: ${v.from} → ${v.to}\n  ${why.get(v.rule.name)}`)
if (errors.length > 0) {
  console.error(`\n${errors.length} boundary violations. A baseline in .dependency-cruiser-known-violations.json only shrinks: never add to it by hand.`)
  process.exit(1)
}
console.log(`✔ boundaries hold (${summary.totalCruised} files, ${summary.ignore} known violations)`)
