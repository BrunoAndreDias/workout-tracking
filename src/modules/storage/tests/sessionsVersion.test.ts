import { beforeEach, describe, expect, it } from 'vitest'
import { createStorageSession, STORES } from '../session.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { note } from '../../../domain/workoutFixtures.ts'
import { parseWorkoutSessions, WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import type { StorageSession } from '../session.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'

let page: StorageSession
beforeEach(() => {
  page = createStorageSession()
})

const KEY = STORES.workoutSessions.key
const copies = (data: Record<string, string>, kind: 'migrated' | 'unreadable') =>
  Object.entries(data)
    .filter(([k]) => k.startsWith(`${KEY}:${kind}:`))
    .map(([, v]) => v)

const FULL = {
  id: 's1',
  date: '2026-10-06',
  workoutDayId: 'd1',
  exercises: [
    {
      exerciseId: 'e1',
      sets: [{ done: true, kg: 10, reps: 12, rir: 2 }],
      target: { kg: 10, reps: 12, rir: 3, rirMax: 5, light: true },
      note: note('Pulso', '2026-10-06T19:12:00'),
    },
  ],
  note: note('Bom treino', '2026-10-06T19:30:00'),
  feel: 4,
  after: [{ date: '2026-10-07', exerciseId: 'e1', note: note('Pulso ainda dói', '2026-10-07T08:10:00') }],
}

describe('workout sessions at version 4', () => {
  it('saves every optional key and reads each one back', () => {
    const storage = memoryStorage()
    page.saveStore(STORES.workoutSessions, expectPresent(parseWorkoutSessions({ version: 4, sessions: [FULL] })), storage)
    expect(JSON.parse(storage.data[KEY])).toEqual({ version: 4, sessions: [FULL] })
    expect(page.loadStore(STORES.workoutSessions, storage)).toEqual([FULL])
  })

  it('reads a version 3 document with all its keys, keeping its text aside before saving it as version 4', () => {
    const v3 = JSON.stringify({ version: 3, sessions: [FULL] })
    const storage = memoryStorage({ [KEY]: v3 })
    page.saveStore(STORES.workoutSessions, page.loadStore(STORES.workoutSessions, storage), storage)
    expect(copies(storage.data, 'migrated')).toEqual([v3])
    expect(JSON.parse(storage.data[KEY])).toEqual({ version: 4, sessions: [FULL] })
  })

  it('is refused, not rewritten, by a build that knows only an older version', () => {
    const newer = JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION + 1, sessions: [{ ...FULL, later: true }] })
    const storage = memoryStorage({ [KEY]: newer })
    const opened = page.openAll(storage)
    expect(opened.data.workoutSessions).toEqual([])
    expect(opened.migrated).toEqual([])
    page.saveMigrated(opened, storage)
    expect(copies(storage.data, 'unreadable')).toEqual([newer])
    expect(storage.data[KEY]).toBe(newer)
  })

})

describe('a document this build refuses', () => {
  it('leaves a newer Workout Plans document in place as the app starts with empty plans', () => {
    const newer = JSON.stringify({ version: STORES.workoutPlans.version + 1, plans: [{ id: 'p1' }], activePlanId: 'p1' })
    const storage = memoryStorage({ [STORES.workoutPlans.key]: newer })
    const opened = page.openAll(storage)
    expect(opened.data.workoutPlans).toEqual({ plans: [], activePlanId: null })
    page.saveMigrated(opened, storage)
    expect(storage.data[STORES.workoutPlans.key]).toBe(newer)
  })

  it('writes over a refused document once the user changes that store', () => {
    const newer = JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION + 1, sessions: [] })
    const storage = memoryStorage({ [KEY]: newer })
    page.loadStore(STORES.workoutSessions, storage)
    page.saveStore(STORES.workoutSessions, expectPresent(parseWorkoutSessions({ version: 4, sessions: [FULL] })), storage)
    expect(JSON.parse(storage.data[KEY])).toEqual({ version: 4, sessions: [FULL] })
    expect(copies(storage.data, 'unreadable')).toEqual([newer])
  })
})
