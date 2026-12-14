import { describe, expect, it } from 'vitest'
import { freshEquipment } from '../../equipment/equipment.ts'
import type { PlannedExercise, WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'
import type { StorageSession } from '../session.ts'
import { STORE_ADDRESS, STORE_ADDRESSES } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { fullStorage } from '../testing.ts'
import { note, ids, date } from '../../../domain/workoutFixtures.ts'
import { CASA } from '../../equipment/testing.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'
import { openOn, saveOpened } from './pages.ts'
import { recordWrites } from '../testing.ts'

function written(save: (page: StorageSession) => boolean): Record<string, string> {
  const storage = memoryStorage({})
  expect(save(openOn(storage))).toBe(true)
  return storage.data
}

describe('the text each store writes', () => {
  it('exercises', () => {
    expect(written((page) => page.saveStore('exercises', [{ id: ids.exercise('x1'), name: 'Supino' }]))).toMatchInlineSnapshot(`
      {
        "workout-tracking:exercises": "{"version":1,"exercises":[{"id":"x1","name":"Supino"}]}",
      }
    `)
  })

  it('workout plans', () => {
    const day = (id: string, exercises: PlannedExercise[] = []) => ({ id: ids.day(id), name: id, exercises })
    const days = [{ ...day('Upper', [{ exerciseId: ids.exercise('x1'), role: 'main', sets: 3, reps: { min: 6, max: 8 } }]), cardio: { minutes: 20, at: 0 } }, day('Lower'), day('Full body')] as const
    const blocks = [{ id: ids.block('wb1'), name: 'Bloco A', weeks: 2, light: true, days, runs: [{ exerciseId: ids.exercise('x1'), weeks: null, since: date('2026-10-05') }] }] as const
    const plans: WorkoutPlan[] = [{ id: ids.plan('wp1'), name: 'Força', split: 'ulf', blocks, start: { blockId: ids.block('wb1'), since: date('2026-10-05') } }]
    expect(written((page) => page.saveStore('workoutPlans', { plans, activePlanId: ids.plan('wp1') }))).toMatchInlineSnapshot(`
      {
        "workout-tracking:workout-plans": "{"version":7,"plans":[{"id":"wp1","name":"Força","split":"ulf","blocks":[{"id":"wb1","name":"Bloco A","weeks":2,"light":true,"days":[{"id":"Upper","name":"Upper","exercises":[{"exerciseId":"x1","role":"main","sets":3,"reps":{"min":6,"max":8}}],"cardio":{"minutes":20,"at":0}},{"id":"Lower","name":"Lower","exercises":[]},{"id":"Full body","name":"Full body","exercises":[]}],"runs":[{"exerciseId":"x1","weeks":null,"since":"2026-10-05"}]}],"start":{"blockId":"wb1","since":"2026-10-05"}}],"activePlanId":"wp1"}",
      }
    `)
  })

  it('workout sessions', () => {
    const sessions: WorkoutSession[] = [
      {
        id: ids.session('s1'),
        date: date('2026-10-05'),
        workoutDayId: ids.day('wd1'),
        dayName: 'Push',
        exercises: [{ exerciseId: ids.exercise('x1'), sets: [{ done: true, reps: 10, kg: 42.5, rir: 2 }, { done: false, reps: null, kg: null, rir: null }], target: { kg: 42.5, reps: 10, rir: 2 }, planned: { role: 'main', sets: 2, reps: { min: 8, max: 10 } }, note: note('Ombro bem', '2026-10-05T18:00:00') }],
        note: note('Bom treino', '2026-10-05T18:30:00'),
      },
    ]
    expect(written((page) => page.saveStore('workoutSessions', sessions))).toMatchInlineSnapshot(`
      {
        "workout-tracking:workout-sessions": "{"version":7,"sessions":[{"id":"s1","date":"2026-10-05","workoutDayId":"wd1","dayName":"Push","exercises":[{"exerciseId":"x1","sets":[{"done":true,"reps":10,"kg":42.5,"rir":2},{"done":false,"reps":null,"kg":null,"rir":null}],"target":{"kg":42.5,"reps":10,"rir":2},"planned":{"role":"main","sets":2,"reps":{"min":8,"max":10}},"note":{"text":"Ombro bem","createdAt":"2026-10-05T18:00:00","updatedAt":"2026-10-05T18:00:00"}}],"note":{"text":"Bom treino","createdAt":"2026-10-05T18:30:00","updatedAt":"2026-10-05T18:30:00"}}]}",
      }
    `)
  })

  it('workout sessions after an edit: the edited session, the others unchanged, the text JSON.stringify writes', () => {
    const s = (id: string, kg: number): WorkoutSession => ({ id: ids.session(id), date: date('2026-10-05'), workoutDayId: null, exercises: [{ exerciseId: ids.exercise('x1'), sets: [{ done: true, reps: 8, kg, rir: null }] }] })
    const plain = (sessions: WorkoutSession[]) => JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions })
    const before = [s('s1', 40), s('s2', 50)]
    expect(written((page) => page.saveStore('workoutSessions', before))[STORE_ADDRESS.workoutSessions]).toBe(plain(before))
    const after = [before[0], s('s2', 52.5)]
    expect(written((page) => page.saveStore('workoutSessions', after))[STORE_ADDRESS.workoutSessions]).toBe(plain(after))
    const emptied = memoryStorage({ [STORE_ADDRESS.workoutSessions]: plain(after) })
    expect(openOn(emptied).saveStore('workoutSessions', [])).toBe(true)
    expect(emptied.data[STORE_ADDRESS.workoutSessions]).toBe(plain([]))
  })
})

describe('saving a store', () => {
  const storageWith = (initial: Record<string, string>) => {
    const storage = memoryStorage(initial)
    const writes = recordWrites(storage)
    return { writes, data: storage.data, page: openOn(storage) }
  }
  const EXERCISES_TEXT = `{"version":${EXERCISES_SCHEMA_VERSION},"exercises":[{"id":"x1","name":"Supino"}]}`

  it('leaves a store read at the current version as it was read, until it changes', () => {
    const { writes, data, page } = storageWith({ [STORE_ADDRESS.exercises]: EXERCISES_TEXT })
    const exercises = page.loadAll().exercises
    expect(page.saveStore('exercises', exercises)).toBe(true)
    expect(writes).toEqual([])
    expect(data[STORE_ADDRESS.exercises]).toBe(EXERCISES_TEXT)
    page.saveStore('exercises', [...exercises, { id: ids.exercise('x2'), name: 'Remada' }])
    expect(data[STORE_ADDRESS.exercises]).toBe(`{"version":${EXERCISES_SCHEMA_VERSION},"exercises":[{"id":"x1","name":"Supino"},{"id":"x2","name":"Remada"}]}`)
  })

  it('writes the default to a storage that lacks the store, as when the user changes a store back to it', () => {
    const storage = memoryStorage({})
    const page = openOn(storage)
    expect(page.saveStore('exercises', [])).toBe(true)
    expect(storage.data).toEqual({ [STORE_ADDRESS.exercises]: `{"version":${EXERCISES_SCHEMA_VERSION},"exercises":[]}` })
  })

  it('writes the default over a stored document, as when the user removes the last item', () => {
    const { data, page } = storageWith({ [STORE_ADDRESS.exercises]: EXERCISES_TEXT })
    expect(page.saveStore('exercises', [])).toBe(true)
    expect(data[STORE_ADDRESS.exercises]).toBe(`{"version":${EXERCISES_SCHEMA_VERSION},"exercises":[]}`)
  })

  it('writes the read value again once the stored text is another', () => {
    const { data, page } = storageWith({ [STORE_ADDRESS.exercises]: EXERCISES_TEXT })
    const exercises = page.loadAll().exercises
    data[STORE_ADDRESS.exercises] = `{"version":${EXERCISES_SCHEMA_VERSION},"exercises":[]}`
    page.saveStore('exercises', exercises)
    expect(data[STORE_ADDRESS.exercises]).toBe(EXERCISES_TEXT)
  })
})

describe('opening the stores as the app starts', () => {
  const SESSIONS_V3 = JSON.stringify({ version: 3, sessions: [] })
  const EXERCISES_TEXT = `{"version":${EXERCISES_SCHEMA_VERSION},"exercises":[{"id":"x1","name":"Supino"}]}`

  it('reports the stores read from an older version, and only those', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: SESSIONS_V3, [STORE_ADDRESS.exercises]: EXERCISES_TEXT, [STORE_ADDRESS.equipment]: '{' })
    const page = openOn(storage)
    const opened = page.openAll()
    expect(opened.toSave).toEqual(['workoutSessions'])
    expect(opened.data).toEqual({ ...openOn(memoryStorage({})).loadAll(), exercises: [{ id: 'x1', name: 'Supino' }], equipment: freshEquipment() })
  })

  it('writes each migrated store at the current version and leaves every other store as it was', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: SESSIONS_V3, [STORE_ADDRESS.exercises]: EXERCISES_TEXT })
    const page = openOn(storage)
    saveOpened(page)
    expect(storage.data[STORE_ADDRESS.workoutSessions]).toBe(JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [] }))
    expect(storage.data[STORE_ADDRESS.exercises]).toBe(EXERCISES_TEXT)
    expect(Object.keys(storage.data).filter((key) => key.includes(':migrated:'))).toHaveLength(1)
  })

  it('writes a migrated store once when the app runs its start twice, as React StrictMode does', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: SESSIONS_V3 })
    const writes = recordWrites(storage)
    const page = openOn(storage)
    const opened = page.openAll()
    writes.length = 0
    page.saveStores(opened.data, opened.toSave)
    page.saveStores(opened.data, opened.toSave)
    expect(writes).toEqual([STORE_ADDRESS.workoutSessions])
  })

  it('writes nothing to a storage that holds no store', () => {
    const storage = memoryStorage({})
    const page = openOn(storage)
    saveOpened(page)
    expect(storage.data).toEqual({})
  })
})

describe('a storage that refuses a write', () => {
  it('reports the store as unsaved until a later save of it succeeds', () => {
    const storage = fullStorage({})
    storage.refuse = () => true
    const page = openOn(storage)
    let changes = 0
    const unsubscribe = page.subscribe(() => changes++)
    expect(page.saveStore('exercises', [{ id: ids.exercise('x1'), name: 'Supino' }])).toBe(false)
    expect(page.storageFull()).toBe(true)
    storage.refuse = (key) => key === STORE_ADDRESS.exercises
    expect(page.saveStore('workoutSessions', [])).toBe(true)
    expect(page.storageFull()).toBe(true)
    storage.refuse = () => false
    expect(page.saveStore('exercises', [{ id: ids.exercise('x1'), name: 'Supino' }])).toBe(true)
    expect(page.storageFull()).toBe(false)
    expect(changes).toBe(2)
    unsubscribe()
  })

  it('lets a serialiser that throws reach the caller instead of reporting storage full', () => {
    const storage = memoryStorage({})
    const page = openOn(storage)
    const toJSON = () => {
      throw new TypeError('serialiser bug')
    }
    const gym = Object.assign({ id: CASA, name: 'Casa', has: [] }, { toJSON })
    expect(() => page.saveStore('equipment', { ...freshEquipment(), gyms: [gym] })).toThrow('serialiser bug')
    expect(page.storageFull()).toBe(false)
    expect(storage.data).toEqual({})
  })
})

describe('loadAll', () => {
  it('gives every store under its name, in the order of the Stores, fresh in a storage that holds none', () => {
    const data = openOn(memoryStorage({})).loadAll()
    expect(Object.keys(data)).toEqual(['exercises', 'workoutPlans', 'workoutSessions', 'equipment', 'settings'])
    expect(data).toEqual({
      exercises: [],
      workoutPlans: { plans: [], activePlanId: null },
      workoutSessions: [],
      equipment: freshEquipment(),
      settings: { rest: { main: 180, secondary: 120, isolation: 90, abs: 60 }, sound: true },
    })
  })

  it('reads every store in the order of the Stores, so their unreadable copies are kept in that order', () => {
    const storage = memoryStorage({})
    for (const address of STORE_ADDRESSES) storage.setItem(address, '{')
    openOn(storage).loadAll()
    const preserved = Object.keys(storage.data).filter((key) => key.includes(':unreadable:'))
    expect(preserved.map((key) => key.slice(0, key.indexOf(':unreadable:')))).toEqual(STORE_ADDRESSES)
  })
})
