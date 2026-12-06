import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const failing = [
  ['plain', "export const v = 'x' as ExerciseId"],
  ['angle', "export const v = <ExerciseId>'x'"],
  ['double', "export const v = 'x' as unknown as ExerciseId"],
  ['union', "export const v = null as ExerciseId | null"],
  ['array', "export const v = [] as ExerciseId[]"],
  ['readonly', "export const v = [] as readonly GymId[]"],
  ['generic', "export const v = [] as Array<ExerciseId>"],
  ['record', "export const v = {} as Record<string, GymId>"],
  ['object', "export const v = {} as { id: ExerciseId }"],
  ['alias', "export const v = 'x' as Day"],
  ['qualified', "export const v = 'x' as T.GymId"],
]
const passing = [
  ['string', "export const v = 'x' as string"],
  ['satisfies', "export const v = 'x' satisfies string"],
  ['annotation', "export const v: ExerciseId[] = []"],
]

const flagged = new Set<string>()
const dir = mkdtempSync(join(tmpdir(), 'brand-lint-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))
beforeAll(() => {
  const files = [...failing, ...passing].map(([name, source]) => {
    const file = join(dir, `${name}.ts`)
    writeFileSync(file, `import type { ExerciseId, GymId, IsoDate as Day } from './types.ts'\nimport type * as T from './types.ts'\n${source}\n`)
    return file
  })
  const run = spawnSync(resolve('node_modules/.bin/oxlint'), ['-c', '.oxlintrc.json', '-f', 'unix', ...files], { encoding: 'utf8' })
  for (const line of run.stdout.split('\n')) {
    if (line.includes('treino-brands(no-brand-casts)')) flagged.add(basename(line.slice(0, line.indexOf(':')), '.ts'))
  }
})

describe('treino-brands/no-brand-casts', () => {
  it.each(failing)('fails a %s cast to a brand', (name) => {
    expect(flagged.has(name)).toBe(true)
  })

  it.each(passing)('passes a %s that builds no brand', (name) => {
    expect(flagged.has(name)).toBe(false)
  })
})
