import { describe, expect, it } from 'vitest'
import { lintSources } from './lintSources.ts'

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

const flagged = lintSources('treino-brands(no-brand-casts)', "import type { ExerciseId, GymId, IsoDate as Day } from './types.ts'\nimport type * as T from './types.ts'\n", [...failing, ...passing])

describe('treino-brands/no-brand-casts', () => {
  it.each(failing)('fails a %s cast to a brand', (name) => {
    expect(flagged.has(name)).toBe(true)
  })

  it.each(passing)('passes a %s that builds no brand', (name) => {
    expect(flagged.has(name)).toBe(false)
  })
})
