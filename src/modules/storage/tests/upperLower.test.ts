import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import type { BrowserStorage } from '../storageText.ts'
import { openOn } from './pages.ts'
import { fullStorage, recordWrites, saveStore } from '../testing.ts'
import { parsed } from './backupFixtures.ts'
import { storedSessions } from '../../workout-session/testing.ts'
import { PUSH_PULL_EXERCISES, pushPullPlans } from '../../workout-plan/testing.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import type { AppData, StoreName } from '../session.ts'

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

const openAndSave = (storage: BrowserStorage) => openOn(storage).openAll()

function serialized<N extends StoreName>(name: N, data: AppData): string {
  const fresh = memoryStorage({})
  saveStore(openOn(fresh), name, data[name])
  return fresh.data[STORE_ADDRESS[name]]
}

describe('opening Push and Pull plans stored before version 7', () => {
  it('saves the plans as Upper and Lower and the Exercises they add, keeping both old texts aside first, and leaves the sessions as they were', () => {
    const storage = stored()
    const { data } = openAndSave(storage)
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBe(serialized('workoutPlans', data))
    expect(storage.data[STORE_ADDRESS.exercises]).toBe(serialized('exercises', data))
    expect(copies(storage.data, STORE_ADDRESS.workoutPlans)).toEqual([PLANS_V6])
    expect(copies(storage.data, STORE_ADDRESS.exercises)).toEqual([EXERCISES])
    expect(storage.data[STORE_ADDRESS.workoutSessions]).toBe(SESSIONS)
  })

  it('reads the saved plans back as they were saved, and converts nothing more on the next start', () => {
    const storage = stored()
    const first = openAndSave(storage)
    const writes = recordWrites(storage)
    const again = openAndSave(storage)
    expect(writes).toEqual([])
    expect(again.data).toEqual(first.data)
    expect(copies(storage.data, STORE_ADDRESS.exercises)).toEqual([EXERCISES])
  })

  it('converts again when a device on an older build writes its version 6 plans after this build converted them, keeping both plans texts and the saved Exercises', () => {
    const storage = stored()
    openAndSave(storage)
    const savedExercises = storage.data[STORE_ADDRESS.exercises]
    const olderDevice = JSON.stringify({ ...pushPullPlans(V6_PLANS), activePlanId: 'quatro' })
    storage.data[STORE_ADDRESS.workoutPlans] = olderDevice
    const again = openAndSave(storage)
    expect(storage.data[STORE_ADDRESS.exercises]).toBe(savedExercises)
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBe(serialized('workoutPlans', again.data))
    expect(copies(storage.data, STORE_ADDRESS.workoutPlans).toSorted()).toEqual([PLANS_V6, olderDevice].toSorted())
  })

  it('leaves the version 6 plans in place when the storage refuses the Exercises they add, so no plan names a missing Exercise', () => {
    const storage = fullStorage({ [STORE_ADDRESS.exercises]: EXERCISES, [STORE_ADDRESS.workoutPlans]: PLANS_V6 })
    storage.refuse = (key) => key === STORE_ADDRESS.exercises
    expect(openAndSave(storage).unsaved).toEqual(['exercises', 'workoutPlans'])
    expect(storage.data[STORE_ADDRESS.exercises]).toBe(EXERCISES)
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBe(PLANS_V6)
    storage.refuse = () => false
    const { data } = openAndSave(storage)
    expect(storage.data[STORE_ADDRESS.exercises]).toBe(serialized('exercises', data))
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBe(serialized('workoutPlans', data))
  })

  it('converts a Backup whose plans are version 6 the same way, before it is applied', () => {
    const data = parsed({ app: 'workout-tracking', version: 1, stores: { exercises: JSON.parse(EXERCISES), workoutPlans: JSON.parse(PLANS_V6) } })
    expect(data).toEqual({ ...openAndSave(stored()).data, workoutSessions: [] })
  })
})
