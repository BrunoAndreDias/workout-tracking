import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

const dir = mkdtempSync(join(tmpdir(), 'brand-lint-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const lint = (name: string, source: string) => {
  const file = join(dir, `${name}.ts`)
  writeFileSync(file, `import type { ExerciseId, GymId, IsoDate as Day } from './types.ts'\nimport type * as T from './types.ts'\n${source}\n`)
  const run = spawnSync('npx', ['oxlint', '-c', '.oxlintrc.json', file], { encoding: 'utf8' })
  return run.stdout.includes('treino-brands(no-brand-casts)')
}

describe('treino-brands/no-brand-casts', () => {
  it.each([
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
  ])('fails a %s cast to a brand', (name, source) => {
    expect(lint(name, source)).toBe(true)
  })

  it.each([
    ['string', "export const v = 'x' as string"],
    ['satisfies', "export const v = 'x' satisfies string"],
    ['annotation', "export const v: ExerciseId[] = []"],
  ])('passes a %s that builds no brand', (name, source) => {
    expect(lint(name, source)).toBe(false)
  })
})
