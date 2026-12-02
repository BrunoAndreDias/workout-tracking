import { beforeEach, describe, expect, it } from 'vitest'
import type { BrowserStorage } from './persistence.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutDayId, WorkoutPlanId, WorkoutSessionId } from './types.ts'
import type { Exercise, PlannedExercise, WorkoutPlan, WorkoutSession } from './workouts.ts'
import { mapStores, storeDef, STORE_NAMES, STORES } from './stores.ts'
import type { StoreDef } from './stores.ts'
import { memoryStorage } from './memoryStorage.ts'
import { note } from './workoutFixtures.ts'
import { createStorageSession } from './storageSession.ts'
import type { StorageSession } from './storageSession.ts'

let page: StorageSession
beforeEach(() => {
  page = createStorageSession()
})

function written(save: (storage: BrowserStorage) => boolean): Record<string, string> {
  const storage = memoryStorage()
  expect(save(storage)).toBe(true)
  return storage.data
}

describe('the text each store writes', () => {
  it('exercises', () => {
    expect(written((s) => page.saveStore(STORES.exercises, [{ id: 'x1' as ExerciseId, name: 'Supino' }], s))).toMatchInlineSnapshot(`
      {
        "workout-tracking:exercises": "{"version":1,"exercises":[{"id":"x1","name":"Supino"}]}",
      }
    `)
  })

  it('workout plans', () => {
    const day = (id: string, exercises: PlannedExercise[] = []) => ({ id: id as WorkoutDayId, name: id, exercises })
    const days = [day('Push', [{ exerciseId: 'x1' as ExerciseId, role: 'main', sets: 3, reps: { min: 6, max: 8 }, weeks: null, since: null }]), day('Pull'), day('Full body')] as const
    const blocks = [{ id: 'wb1' as WorkoutBlockId, name: 'Bloco A', weeks: 2, light: true, days }] as const
    const plans: WorkoutPlan[] = [{ id: 'wp1' as WorkoutPlanId, name: 'Força', split: 'ppf', blocks, start: { blockId: 'wb1' as WorkoutBlockId, since: '2026-10-05' as IsoDate } }]
    expect(written((s) => page.saveStore(STORES.workoutPlans, { plans, activePlanId: 'wp1' as WorkoutPlanId }, s))).toMatchInlineSnapshot(`
      {
        "workout-tracking:workout-plans": "{"version":4,"plans":[{"id":"wp1","name":"Força","split":"ppf","blocks":[{"id":"wb1","name":"Bloco A","weeks":2,"light":true,"days":[{"id":"Push","name":"Push","exercises":[{"exerciseId":"x1","role":"main","sets":3,"reps":{"min":6,"max":8},"weeks":null,"since":null}]},{"id":"Pull","name":"Pull","exercises":[]},{"id":"Full body","name":"Full body","exercises":[]}]}],"start":{"blockId":"wb1","since":"2026-10-05"}}],"activePlanId":"wp1"}",
      }
    `)
  })

  it('workout sessions', () => {
    const sessions: WorkoutSession[] = [
      {
        id: 's1' as WorkoutSessionId,
        date: '2026-10-05' as IsoDate,
        workoutDayId: 'wd1' as WorkoutDayId,
        exercises: [{ exerciseId: 'x1' as ExerciseId, sets: [{ done: true, reps: 10, kg: 42.5, rir: 2 }, { done: false, reps: null, kg: null, rir: null }], target: { kg: 42.5, reps: 10, rir: 2 }, note: note('Ombro bem', '2026-10-05T18:00:00') }],
        note: note('Bom treino', '2026-10-05T18:30:00'),
      },
    ]
    expect(written((s) => page.saveStore(STORES.workoutSessions, sessions, s))).toMatchInlineSnapshot(`
      {
        "workout-tracking:workout-sessions": "{"version":4,"sessions":[{"id":"s1","date":"2026-10-05","workoutDayId":"wd1","exercises":[{"exerciseId":"x1","sets":[{"done":true,"reps":10,"kg":42.5,"rir":2},{"done":false,"reps":null,"kg":null,"rir":null}],"target":{"kg":42.5,"reps":10,"rir":2},"note":{"text":"Ombro bem","createdAt":"2026-10-05T18:00:00","updatedAt":"2026-10-05T18:00:00"}}],"note":{"text":"Bom treino","createdAt":"2026-10-05T18:30:00","updatedAt":"2026-10-05T18:30:00"}}]}",
      }
    `)
  })

  it('workout sessions after an edit: the edited session, the others unchanged, the text JSON.stringify writes', () => {
    const s = (id: string, kg: number): WorkoutSession => ({ id: id as WorkoutSessionId, date: '2026-10-05' as IsoDate, workoutDayId: null, exercises: [{ exerciseId: 'x1' as ExerciseId, sets: [{ done: true, reps: 8, kg, rir: null }] }] })
    const plain = (sessions: WorkoutSession[]) => JSON.stringify({ version: 4, sessions })
    const before = [s('s1', 40), s('s2', 50)]
    expect(written((st) => page.saveStore(STORES.workoutSessions, before, st))['workout-tracking:workout-sessions']).toBe(plain(before))
    const after = [before[0], s('s2', 52.5)]
    expect(written((st) => page.saveStore(STORES.workoutSessions, after, st))['workout-tracking:workout-sessions']).toBe(plain(after))
    const emptied = memoryStorage({ 'workout-tracking:workout-sessions': plain(after) })
    expect(page.saveStore(STORES.workoutSessions, [], emptied)).toBe(true)
    expect(emptied.data['workout-tracking:workout-sessions']).toBe(plain([]))
  })
})

describe('saving a store', () => {
  const storageWith = (data: Record<string, string>) => {
    const writes: string[] = []
    return { writes, data, storage: { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (writes.push(k), (data[k] = v)), removeItem: (k: string) => void delete data[k] } }
  }
  const EXERCISES_TEXT = '{"version":1,"exercises":[{"id":"x1","name":"Supino"}]}'

  it('leaves a store read at the current version as it was read, until it changes', () => {
    const { writes, data, storage } = storageWith({ [STORES.exercises.key]: EXERCISES_TEXT })
    const exercises = page.loadStore(STORES.exercises, storage)
    expect(page.saveStore(STORES.exercises, exercises, storage)).toBe(true)
    expect(writes).toEqual([])
    expect(data[STORES.exercises.key]).toBe(EXERCISES_TEXT)
    page.saveStore(STORES.exercises, [...exercises, { id: 'x2' as ExerciseId, name: 'Remada' }], storage)
    expect(data[STORES.exercises.key]).toBe('{"version":1,"exercises":[{"id":"x1","name":"Supino"},{"id":"x2","name":"Remada"}]}')
  })

  it('writes the default to a storage that lacks the store, as when the user changes a store back to it', () => {
    const storage = memoryStorage()
    expect(page.saveStore(STORES.exercises, [], storage)).toBe(true)
    expect(storage.data).toEqual({ [STORES.exercises.key]: '{"version":1,"exercises":[]}' })
  })

  it('writes the default over a stored document, as when the user removes the last item', () => {
    const { data, storage } = storageWith({ [STORES.exercises.key]: EXERCISES_TEXT })
    expect(page.saveStore(STORES.exercises, [], storage)).toBe(true)
    expect(data[STORES.exercises.key]).toBe('{"version":1,"exercises":[]}')
  })

  it('writes the read value again once the stored text is another', () => {
    const { data, storage } = storageWith({ [STORES.exercises.key]: EXERCISES_TEXT })
    const exercises = page.loadStore(STORES.exercises, storage)
    data[STORES.exercises.key] = '{"version":1,"exercises":[]}'
    page.saveStore(STORES.exercises, exercises, storage)
    expect(data[STORES.exercises.key]).toBe(EXERCISES_TEXT)
  })
})

describe('opening the stores as the app starts', () => {
  const PLANS_V3 = JSON.stringify({ version: 3, plans: [], activePlanId: null })
  const EXERCISES_TEXT = '{"version":1,"exercises":[{"id":"x1","name":"Supino"}]}'

  it('reports the stores read from an older version, and only those', () => {
    const storage = memoryStorage({ [STORES.workoutPlans.key]: PLANS_V3, [STORES.exercises.key]: EXERCISES_TEXT, [STORES.equipment.key]: '{' })
    const opened = page.openAll(storage)
    expect(opened.migrated).toEqual(['workoutPlans'])
    expect(opened.data).toEqual({ ...page.loadAll(memoryStorage()), exercises: [{ id: 'x1', name: 'Supino' }], equipment: STORES.equipment.fresh() })
  })

  it('writes each migrated store at the current version and leaves every other store as it was', () => {
    const storage = memoryStorage({ [STORES.workoutPlans.key]: PLANS_V3, [STORES.exercises.key]: EXERCISES_TEXT })
    page.saveMigrated(page.openAll(storage), storage)
    expect(storage.data[STORES.workoutPlans.key]).toBe('{"version":4,"plans":[],"activePlanId":null}')
    expect(storage.data[STORES.exercises.key]).toBe(EXERCISES_TEXT)
    expect(Object.keys(storage.data).filter((key) => key.includes(':migrated:'))).toHaveLength(1)
  })

  it('writes a migrated store once when the app runs its start twice, as React StrictMode does', () => {
    const writes: string[] = []
    const storage = memoryStorage({ [STORES.workoutPlans.key]: PLANS_V3 })
    const opened = page.openAll(storage)
    const counting = { ...storage, setItem: (key: string, text: string) => void (writes.push(key), storage.setItem(key, text)) }
    page.saveMigrated(opened, counting)
    page.saveMigrated(opened, counting)
    expect(writes).toEqual([STORES.workoutPlans.key])
  })

  it('writes nothing to a storage that holds no store', () => {
    const storage = memoryStorage()
    page.saveMigrated(page.openAll(storage), storage)
    expect(storage.data).toEqual({})
  })
})

describe('a storage that refuses a write', () => {
  it('reports the store as unsaved until a later save of it succeeds', () => {
    let refuse = true
    const data: Record<string, string> = {}
    const storage = {
      getItem: (k: string) => data[k] ?? null,
      setItem(k: string, v: string) {
        if (refuse) throw new DOMException('full', 'QuotaExceededError')
        data[k] = v
      },
    }
    let changes = 0
    const unsubscribe = page.subscribe(() => changes++)
    expect(page.saveStore(STORES.exercises, [{ id: 'x1' as ExerciseId, name: 'Supino' }], storage)).toBe(false)
    expect(page.storageFull()).toBe(true)
    expect(page.saveStore(STORES.workoutSessions, [], { getItem: () => null, setItem: () => {} })).toBe(true)
    expect(page.storageFull()).toBe(true)
    refuse = false
    expect(page.saveStore(STORES.exercises, [{ id: 'x1' as ExerciseId, name: 'Supino' }], storage)).toBe(true)
    expect(page.storageFull()).toBe(false)
    expect(changes).toBe(2)
    unsubscribe()
  })

  it('lets a serialiser that throws reach the caller instead of reporting storage full', () => {
    const broken: StoreDef<readonly Exercise[]> = {
      ...STORES.exercises,
      serialize: () => {
        throw new TypeError('serialiser bug')
      },
    }
    const storage = memoryStorage()
    expect(() => page.saveStore(broken, [], storage)).toThrow('serialiser bug')
    expect(page.storageFull()).toBe(false)
    expect(storage.data).toEqual({})
  })

  it('reports a save with no storage at all as failed until a later save of that store succeeds', () => {
    expect(page.storageFull()).toBe(false)
    expect(page.saveStore(STORES.exercises, [], null)).toBe(false)
    expect(page.storageFull()).toBe(true)
    expect(page.saveStore(STORES.exercises, [], memoryStorage())).toBe(true)
    expect(page.storageFull()).toBe(false)
  })
})

describe('mapStores', () => {
  it('calls the function once per store, in the order of STORE_NAMES, with that store and keeps what it returns under its name', () => {
    const seen: string[] = []
    const data = mapStores((name, def) => {
      seen.push(name)
      expect(def).toBe(STORES[name])
      return def.fresh()
    })
    expect(seen).toEqual(STORE_NAMES)
    expect(Object.keys(data)).toEqual(STORE_NAMES)
    expect(data).toEqual(page.loadAll(memoryStorage()))
  })

  it('storeDef gives each name its own store', () => {
    for (const name of STORE_NAMES) expect(storeDef(name)).toBe(STORES[name])
  })
})

describe('loadAll', () => {
  it('reads every store in the order of STORE_NAMES, so their unreadable copies are kept in that order', () => {
    const storage = memoryStorage()
    for (const name of STORE_NAMES) storage.setItem(STORES[name].key, '{')
    page.loadAll(storage)
    const preserved = Object.keys(storage.data).filter((key) => key.includes(':unreadable:'))
    expect(preserved.map((key) => key.slice(0, key.indexOf(':unreadable:')))).toEqual(STORE_NAMES.map((name) => STORES[name].key))
  })
})
