import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const failing = [
  ['default-path', "export const v = dbPath({})"],
  ['data-dir', "export const v = join(homedir(), '.workout-tracking', 'workout.sqlite')"],
]
const passing = [
  ['env', 'export const v = dbPath(process.env)'],
  ['check', "export const v = isRealDatabase('/tmp/x.sqlite')"],
]

const flagged = new Set<string>()
const dir = mkdtempSync(join(tmpdir(), 'real-database-lint-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))
beforeAll(() => {
  const files = [...failing, ...passing].map(([name, source]) => {
    const file = join(dir, `${name}.ts`)
    writeFileSync(file, `import { dbPath, isRealDatabase, join, homedir } from './deps.ts'\n${source}\n`)
    return file
  })
  const run = spawnSync(resolve('node_modules/.bin/oxlint'), ['-c', '.oxlintrc.json', '-f', 'unix', ...files], { encoding: 'utf8' })
  for (const line of run.stdout.split('\n')) {
    if (line.includes('treino-db(one-real-database-check)')) flagged.add(basename(line.slice(0, line.indexOf(':')), '.ts'))
  }
})

describe('treino-db/one-real-database-check', () => {
  it.each(failing)('flags %s', (name) => expect(flagged.has(name)).toBe(true))
  it.each(passing)('allows %s', (name) => expect(flagged.has(name)).toBe(false))
})
