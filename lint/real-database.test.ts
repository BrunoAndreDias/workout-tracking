import { describe, expect, it } from 'vitest'
import { lintSources } from './lintSources.ts'

const failing = [
  ['default-path', "export const v = dbPath({})"],
  ['data-dir', "export const v = join(homedir(), '.workout-tracking', 'workout.sqlite')"],
]
const passing = [
  ['env', 'export const v = dbPath(process.env)'],
  ['check', "export const v = isRealDatabase('/tmp/x.sqlite')"],
]

const flagged = lintSources('treino-db(one-real-database-check)', "import { dbPath, isRealDatabase, join, homedir } from './deps.ts'\n", [...failing, ...passing])

describe('treino-db/one-real-database-check', () => {
  it.each(failing)('flags %s', (name) => expect(flagged.has(name)).toBe(true))
  it.each(passing)('allows %s', (name) => expect(flagged.has(name)).toBe(false))
})
