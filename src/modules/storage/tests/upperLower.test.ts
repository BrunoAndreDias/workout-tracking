import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import type { BrowserStorage } from '../storageText.ts'
import { openOn } from './pages.ts'
import { fullStorage } from '../testing.ts'
import { parsed } from './backupFixtures.ts'
import { storedSessions } from '../../workout-session/testing.ts'
import { PUSH_PULL_EXERCISES, pushPullPlans } from '../../workout-plan/testing.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'

const V6_PLANS = 6
const PLANS_V6 = JSON.stringify(pushPullPlans(V6_PLANS))
const EXERCISES = JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: PUSH_PULL_EXERCISES })
const PUSHED = { id: 's1', date: '2026-10-05', workoutDayId: 'a-push', dayName: 'Push', exercises: [{ exerciseId: 'supino', sets: [{ done: true, kg: 60, reps: 8, rir: 2 }], planned: { role: 'main', sets: 4, reps: { min: 8, max: 12 } } }] }
const SESSIONS = JSON.stringify(storedSessions([PUSHED]))

const copies = (data: Record<string, string>, key: string) =>
  Object.entries(data)
    .filter(([k]) => k.startsWith(`${key}:migrated:`))
    .map(([, v]) => v)

const stored = () => memoryStorage({ [STORE_ADDRESS.exercises]: EXERCISES, [STORE_ADDRESS.workoutPlans]: PLANS_V6, [STORE_ADDRESS.workoutSessions]: SESSIONS })

function openAndSave(storage: BrowserStorage) {
  const page = openOn(storage)
  const opened = page.openAll()
  page.saveMigrated(opened)
  return opened
}

describe('opening Push and Pull plans stored before version 7', () => {
  it('saves the plans as Upper and Lower and the Exercises they add, keeping both old texts aside first', () => {
    const storage = stored()
    const opened = openAndSave(storage)
    expect(opened.migrated.toSorted()).toEqual(['exercises', 'workoutPlans'])
    const plans = JSON.parse(storage.data[STORE_ADDRESS.workoutPlans])
    expect(plans.version).toBe(WORKOUT_PLANS_SCHEMA_VERSION)
    expect(plans.plans[0].split).toBe('ulf')
    expect(plans.plans[0].blocks[0].days.map((d: { name: string }) => d.name)).toEqual(['Upper', 'Lower', 'Full body'])
    const names = JSON.parse(storage.data[STORE_ADDRESS.exercises]).exercises.map((e: { name: string }) => e.name)
    expect(names).toEqual([...PUSH_PULL_EXERCISES.map((e) => e.name), 'Standing Overhead Barbell Press', 'Leg Press', 'Leg Curls', 'Leg Extensions', 'Standing Calf Raises'])
    expect(copies(storage.data, STORE_ADDRESS.workoutPlans)).toEqual([PLANS_V6])
    expect(copies(storage.data, STORE_ADDRESS.exercises)).toEqual([EXERCISES])
  })

  it('leaves the logged sessions as they were, still named Push, and their day still found', () => {
    const storage = stored()
    const { data } = openAndSave(storage)
    expect(storage.data[STORE_ADDRESS.workoutSessions]).toBe(SESSIONS)
    expect(data.workoutSessions[0].dayName).toBe('Push')
    expect(data.workoutPlans.plans[0].blocks[0].days[0]).toMatchObject({ id: 'a-push', name: 'Upper' })
  })

  it('reads the saved plans back as they were saved, and converts nothing more on the next start', () => {
    const storage = stored()
    const first = openAndSave(storage)
    const again = openAndSave(storage)
    expect(again.migrated).toEqual([])
    expect(again.data).toEqual(first.data)
    expect(copies(storage.data, STORE_ADDRESS.exercises)).toEqual([EXERCISES])
  })

  it('converts again when a device on an older build writes its version 6 plans after this build converted them, adding no Exercise twice', () => {
    const storage = stored()
    const first = openAndSave(storage)
    const olderDevice = JSON.stringify({ ...pushPullPlans(V6_PLANS), activePlanId: 'quatro' })
    storage.data[STORE_ADDRESS.workoutPlans] = olderDevice
    const again = openAndSave(storage)
    expect(again.data.exercises).toEqual(first.data.exercises)
    expect(again.data.workoutPlans.plans).toEqual(first.data.workoutPlans.plans)
    expect(copies(storage.data, STORE_ADDRESS.workoutPlans).toSorted()).toEqual([PLANS_V6, olderDevice].toSorted())
  })

  it('leaves the version 6 plans in place when the storage refuses the Exercises they add, so no plan names a missing Exercise', () => {
    const storage = fullStorage({ [STORE_ADDRESS.exercises]: EXERCISES, [STORE_ADDRESS.workoutPlans]: PLANS_V6 })
    storage.refuse = (key) => key === STORE_ADDRESS.exercises
    openAndSave(storage)
    expect(storage.data[STORE_ADDRESS.exercises]).toBe(EXERCISES)
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBe(PLANS_V6)
    storage.refuse = () => false
    expect(openAndSave(storage).data.workoutPlans.plans[0].blocks[0].days[0].name).toBe('Upper')
  })

  it('rewrites no Exercise when the plans hold no 3-day plan', () => {
    const fourDays = JSON.stringify({ ...pushPullPlans(V6_PLANS), plans: [pushPullPlans(V6_PLANS).plans[1]], activePlanId: 'quatro' })
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: EXERCISES, [STORE_ADDRESS.workoutPlans]: fourDays })
    expect(openAndSave(storage).migrated).toEqual(['workoutPlans'])
    expect(storage.data[STORE_ADDRESS.exercises]).toBe(EXERCISES)
    expect(copies(storage.data, STORE_ADDRESS.exercises)).toEqual([])
  })

  it('converts a Backup whose plans are version 6 the same way, before it is applied', () => {
    const data = parsed({ app: 'workout-tracking', version: 1, stores: { exercises: JSON.parse(EXERCISES), workoutPlans: JSON.parse(PLANS_V6) } })
    expect(data).toEqual({ ...openAndSave(stored()).data, workoutSessions: [] })
  })
})
