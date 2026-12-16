import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { openOn, storedExercises } from './pages.ts'
import { parsed } from './backupFixtures.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'
import { pushPullPlans, PUSH_PULL_EXERCISES } from '../../workout-plan/testing.ts'

const V5_PLANS = 5
const V6_PLANS = 6
const V7_PLANS = 7
const ADDRESS = STORE_ADDRESS.workoutPlans

const day = (id: string, exercises: object[] = []) => ({ id, name: id, exercises })
const ROW = { exerciseId: 'x1', role: 'main', sets: 3, reps: { min: 6, max: 8 } }
const RUNS = [{ exerciseId: 'x1', weeks: null, since: '2026-10-05' }]
const v7Block = (id: string, light: boolean) => ({ id, name: `Bloco ${id}`, weeks: light ? 1 : 8, light, days: [day(`${id}1`, [ROW]), day(`${id}2`), day(`${id}3`)], runs: RUNS })
const V7 = { version: V7_PLANS, plans: [{ id: 'p1', name: 'Força', split: 'ulf', blocks: [v7Block('A', false), v7Block('B', true)], start: { blockId: 'A', since: '2026-10-05' } }], activePlanId: 'p1' }
const V7_TEXT = JSON.stringify(V7)

const migrated = (data: Record<string, string>) =>
  Object.entries(data)
    .filter(([k]) => k.startsWith(`${ADDRESS}:migrated:`))
    .map(([, v]) => v)

const lightEvery = (plans: { plans: readonly { blocks: readonly { lightEvery: unknown }[] }[] }) => plans.plans.map((p) => p.blocks.map((b) => b.lightEvery))

describe('Workout Plans stored before light weeks came on a rhythm', () => {
  it('opens a version 7 document with a block saved light as light every week and any other off, keeping its text aside before saving it at the current version', () => {
    const storage = memoryStorage({ ...storedExercises('x1'), [ADDRESS]: V7_TEXT })
    const { data } = openOn(storage).openAll()
    expect(lightEvery(data.workoutPlans)).toEqual([[null, 1]])
    expect(migrated(storage.data)).toEqual([V7_TEXT])
    const saved = JSON.parse(storage.data[ADDRESS])
    expect(saved.version).toBe(WORKOUT_PLANS_SCHEMA_VERSION)
    expect(saved.plans[0].blocks.map((b: Record<string, unknown>) => [b.lightEvery, 'light' in b])).toEqual([
      [null, false],
      [1, false],
    ])
  })

  it('converts a Backup whose plans are version 7 the same way, before it is applied', () => {
    const exercises = { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'x1', name: 'Supino' }] }
    const data = parsed({ app: 'workout-tracking', version: 1, stores: { exercises, workoutPlans: V7 } })
    expect(lightEvery(data.workoutPlans)).toEqual([[null, 1]])
  })

  it.each([V5_PLANS, V6_PLANS])('converts a Backup whose plans are version %i the same way', (version) => {
    const exercises = { version: EXERCISES_SCHEMA_VERSION, exercises: PUSH_PULL_EXERCISES }
    const data = parsed({ app: 'workout-tracking', version: 1, stores: { exercises, workoutPlans: pushPullPlans(version) } })
    expect(lightEvery(data.workoutPlans)).toEqual([[null, 1], [null]])
  })
})
