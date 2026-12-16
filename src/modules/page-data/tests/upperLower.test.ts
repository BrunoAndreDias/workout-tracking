import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { fullStorage } from '../../storage/testing.ts'
import { memoryStoreServer } from '../../store-server/testing.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { PUSH_PULL_EXERCISES, pushPullPlans } from '../../workout-plan/testing.ts'
import { open, openPage } from './fakeBrowser.ts'

const V6_PLANS = 6
const EXERCISES_DOC = JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: PUSH_PULL_EXERCISES })
const PLANS_V6 = JSON.stringify(pushPullPlans(V6_PLANS))

const storedNames = (storage: { data: Record<string, string> }) => new Set(JSON.parse(storage.data[STORE_ADDRESS.exercises]).exercises.map((e: { id: string }) => e.id))
const plannedIds = (storage: { data: Record<string, string> }): string[] =>
  JSON.parse(storage.data[STORE_ADDRESS.workoutPlans]).plans.flatMap((p: { blocks: { days: { exercises: { exerciseId: string }[] }[] }[] }) => p.blocks.flatMap((b) => b.days.flatMap((d) => d.exercises.map((e) => e.exerciseId))))

describe('converting Push and Pull plans when the storage refuses the Exercises they add', () => {
  it('saves no plan that names an Exercise the stored Exercises lack, through later edits, and saves both once the storage takes them', async () => {
    const storage = fullStorage({ [STORE_ADDRESS.exercises]: EXERCISES_DOC, [STORE_ADDRESS.workoutPlans]: PLANS_V6 })
    storage.refuse = (key) => key === STORE_ADDRESS.exercises
    const store = memoryStoreServer({})
    const page = await openPage(storage, store)
    expect(page.current().workouts.plans[0].blocks[0].days[0].name).toBe('Upper')
    page.changeWorkouts({ type: 'activatePlan', planId: ids.plan('quatro') })
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBe(PLANS_V6)
    expect(plannedIds(storage).every((id) => storedNames(storage).has(id))).toBe(true)

    storage.refuse = () => false
    page.changeWorkouts({ type: 'activatePlan', planId: ids.plan('tres') })
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutPlans]).plans[0].split).toBe('ulf')
    expect(plannedIds(storage).every((id) => storedNames(storage).has(id))).toBe(true)
    expect((await openPage(storage, store)).current().workouts.plans[0].blocks[0].days.map((d) => d.name)).toEqual(['Upper', 'Lower', 'Full body'])
  })

  it('saves the converted plans and their Exercises when the page is left, once the storage takes them, with no edit', async () => {
    const storage = fullStorage({ [STORE_ADDRESS.exercises]: EXERCISES_DOC, [STORE_ADDRESS.workoutPlans]: PLANS_V6 })
    storage.refuse = (key) => key === STORE_ADDRESS.exercises
    const { opening, window } = open(storage, memoryStoreServer({}))
    await opening
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBe(PLANS_V6)

    storage.refuse = () => false
    window.dispatchEvent(new Event('pagehide'))
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutPlans]).plans[0].split).toBe('ulf')
    expect(plannedIds(storage).every((id) => storedNames(storage).has(id))).toBe(true)
  })
})
