import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { openOn, storedExercises } from './pages.ts'
import { parsed } from './backupFixtures.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'
import { pushPullPlans, PUSH_PULL_EXERCISES } from '../../workout-plan/testing.ts'

const V5_PLANS = 5
const V8_PLANS = 8
const ADDRESS = STORE_ADDRESS.workoutPlans

const IDS = ['x1', 'x2', 'x3'] as const
const ROWS = IDS.map((exerciseId) => ({ exerciseId, role: 'isolation', sets: 3, reps: { min: 10, max: 15 } }))
const RUNS = [
  { exerciseId: 'x1', weeks: 8, since: '2026-10-05' },
  { exerciseId: 'x2', weeks: 5, since: '2026-10-05' },
  { exerciseId: 'x3', weeks: null, since: '2026-10-05' },
]
const day = (id: string, exercises: object[] = []) => ({ id, name: id, exercises })
const block = { id: 'A', name: 'Bloco A', weeks: 12, lightEvery: 6, days: [day('A1', ROWS), day('A2'), day('A3')], runs: RUNS }
const V8 = { version: V8_PLANS, plans: [{ id: 'p1', name: 'Força', split: 'ulf', blocks: [block], start: { blockId: 'A', since: '2026-10-05' } }], activePlanId: 'p1' }
const V8_TEXT = JSON.stringify(V8)

const migrated = (data: Record<string, string>) =>
  Object.entries(data)
    .filter(([k]) => k.startsWith(`${ADDRESS}:migrated:`))
    .map(([, v]) => v)

const runWeeks = (plans: { plans: readonly { blocks: readonly { runs: readonly { weeks: number | null }[] }[] }[] }) => plans.plans.map((p) => p.blocks.map((b) => b.runs.map((r) => r.weeks)))

describe('Workout Plans stored before accessories were reviewed when they stall', () => {
  it('opens a version 8 document with every run of exactly 8 weeks at 12 and the others as they were, keeping its text aside before saving it at the current version', () => {
    const storage = memoryStorage({ ...storedExercises(...IDS), [ADDRESS]: V8_TEXT })
    const { data } = openOn(storage).openAll()
    expect(runWeeks(data.workoutPlans)).toEqual([[[12, 5, null]]])
    expect(migrated(storage.data)).toEqual([V8_TEXT])
    const saved = JSON.parse(storage.data[ADDRESS])
    expect(saved.version).toBe(WORKOUT_PLANS_SCHEMA_VERSION)
    expect(runWeeks(saved)).toEqual([[[12, 5, null]]])
  })

  it('converts a Backup whose plans are version 8 the same way, before it is applied', () => {
    const exercises = { version: EXERCISES_SCHEMA_VERSION, exercises: IDS.map((id) => ({ id, name: `Exercício ${id}` })) }
    const data = parsed({ app: 'workout-tracking', version: 1, stores: { exercises, workoutPlans: V8 } })
    expect(runWeeks(data.workoutPlans)).toEqual([[[12, 5, null]]])
  })

  it('converts a Backup whose plans are version 5 the same way', () => {
    const exercises = { version: EXERCISES_SCHEMA_VERSION, exercises: PUSH_PULL_EXERCISES }
    const stored = pushPullPlans(V5_PLANS)
    const eights = runWeeks(stored).flat(2).filter((w) => w === 8).length
    const data = parsed({ app: 'workout-tracking', version: 1, stores: { exercises, workoutPlans: stored } })
    expect(eights).toBeGreaterThan(0)
    expect(runWeeks(data.workoutPlans).flat(2)).not.toContain(8)
  })
})
