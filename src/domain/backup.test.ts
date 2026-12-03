import { beforeEach, describe, expect, it } from 'vitest'
import { exportBackup, mergeBackup, parseBackup, writeAll } from './backup.ts'
import { freshEquipment, needsOf } from './equipment.ts'
import type { EquipmentAction } from './equipment.ts'
import type { AppData } from './stores.ts'
import type { ExerciseId, GymId, IsoDate, WorkoutBlockId, WorkoutDayId, WorkoutPlanId, WorkoutSessionId } from './types.ts'
import type { WorkoutPlan, WorkoutSession } from './workouts.ts'
import { STORES } from './stores.ts'
import { fullStorage, memoryStorage } from './memoryStorage.ts'
import { CASA, ELASTICOS, SUPINO, material, note } from './workoutFixtures.ts'
import { createStorageSession } from './storageSession.ts'
import type { StorageSession } from './storageSession.ts'

let page: StorageSession
beforeEach(() => {
  page = createStorageSession()
})

function quotaStorage(initial: Record<string, string>, failOn: number) {
  const storage = memoryStorage(initial)
  const write = storage.setItem
  let writes = 0
  storage.setItem = (k: string, v: string) => {
    if (++writes === failOn) throw new Error('QuotaExceededError')
    write(k, v)
  }
  return storage
}

const SUPINO_EXERCISE = { id: SUPINO, name: 'Supino' }
const PEITO_DAY = { id: 'wd-1' as WorkoutDayId, name: 'Peito', exercises: [{ exerciseId: SUPINO, role: 'main' as const, sets: 3, reps: { min: 8, max: 12 }, weeks: null, since: null }] }
const restDay = (id: string) => ({ id: id as WorkoutDayId, name: id, exercises: [] })
const PEITO: WorkoutPlan = {
  id: 'wp-1' as WorkoutPlanId,
  name: 'Força',
  split: 'ppf',
  blocks: [{ id: 'wb-1' as WorkoutBlockId, name: 'Bloco A', weeks: 1, light: false, days: [PEITO_DAY, restDay('wd-1b'), restDay('wd-1c')] }],
  start: { blockId: 'wb-1' as WorkoutBlockId, since: '2026-05-04' as IsoDate },
}
const workout = (id: string, exerciseId: ExerciseId): WorkoutSession => ({
  id: id as WorkoutSessionId,
  date: '2026-05-01' as IsoDate,
  workoutDayId: null,
  exercises: [{ exerciseId, sets: [{ done: true, reps: 8, kg: 60, rir: null }] }],
})
const casaWith = (...actions: EquipmentAction[]) => material({ type: 'addGym', gymId: CASA, name: 'Casa' }, { type: 'addCustom', id: ELASTICOS, name: 'Elásticos' }, ...actions)
const EMPTY: AppData = { exercises: [], workoutPlans: { plans: [], activePlanId: null }, workoutSessions: [], equipment: freshEquipment() }

function filled() {
  const storage = memoryStorage()
  page.saveStore(STORES.exercises, [SUPINO_EXERCISE], storage)
  page.saveStore(STORES.workoutPlans, { plans: [PEITO], activePlanId: PEITO.id }, storage)
  page.saveStore(STORES.workoutSessions, [workout('ws-1', SUPINO)], storage)
  page.saveStore(STORES.equipment, casaWith({ type: 'toggleHas', gymId: CASA, equipmentId: ELASTICOS }), storage)
  return storage
}

const parsed = (raw: unknown): AppData => {
  const r = parseBackup(raw)
  if (!r.ok) throw new Error(r.error)
  return r.value
}

const merged = (current: AppData, incoming: AppData): AppData => {
  const r = mergeBackup(current, incoming)
  if (!r.ok) throw new Error(r.error)
  return r.value
}

describe('backup', () => {
  it('round-trips every store through export and parse', () => {
    const storage = filled()
    const { file, skipped } = exportBackup(storage, STORES, new Date('2026-06-01T10:00:00Z'))
    expect(skipped).toEqual([])
    expect([file.app, file.version, file.exportedAt]).toEqual(['workout-tracking', 1, '2026-06-01T10:00:00.000Z'])
    expect(file.stores.workoutSessions).toEqual(JSON.parse(storage.data[STORES.workoutSessions.key]))
    const data = parsed(JSON.parse(JSON.stringify(file)))
    expect(data).toEqual(page.loadAll(storage))
  })

  it('leaves out stores that are missing and accepts them missing', () => {
    const { file } = exportBackup(memoryStorage(), STORES)
    expect(file.stores).toEqual({})
    expect(parsed(file)).toEqual(page.loadAll(memoryStorage()))
  })

  it('imports a Backup from before the Apple Watch was removed, ignoring its watch stores', () => {
    const { file } = exportBackup(filled(), STORES)
    const old = { ...file, stores: { ...file.stores, health: { version: 1, samples: [{ date: '2026-05-01', metric: 'steps', value: 8123 }] }, watchWorkouts: { version: 1, workouts: [] } } }
    const data = parsed(old)
    expect(Object.keys(data)).toEqual(['exercises', 'workoutPlans', 'workoutSessions', 'equipment'])
    expect(data).toEqual(page.loadAll(filled()))
  })

  it.each([
    ['not a backup', { foo: 1 }, 'Este ficheiro não é uma cópia de segurança do Treino.'],
    ['a meal app Backup', { app: 'plano-alimentar', version: 1, stores: { exercises: { version: 1, exercises: [SUPINO_EXERCISE] } } }, 'Este ficheiro não é uma cópia de segurança do Treino.'],
    ['an unknown version', { app: 'workout-tracking', version: 2, stores: {} }, 'Esta cópia de segurança é de uma versão que a app não conhece.'],
    ['no stores', { app: 'workout-tracking', version: 1 }, 'A cópia de segurança está danificada: faltam os dados.'],
    [
      'a set with fractional reps',
      { app: 'workout-tracking', version: 1, stores: { workoutSessions: { version: 1, sessions: [{ ...workout('s', SUPINO), exercises: [{ exerciseId: 'x', sets: [{ reps: 2.5, kg: null }] }] }] } } },
      'A cópia de segurança está danificada: os dados de treinos não são válidos. Não foi alterado nada.',
    ],
    [
      'two exercises with the same name',
      { app: 'workout-tracking', version: 1, stores: { exercises: { version: 1, exercises: [SUPINO_EXERCISE, { id: 'other', name: 'supino ' }] } } },
      'A cópia de segurança está danificada: os dados de exercícios não são válidos. Não foi alterado nada.',
    ],
    [
      'an active plan that is not there',
      { app: 'workout-tracking', version: 1, stores: { workoutPlans: { version: 3, plans: [PEITO], activePlanId: 'gone' } } },
      'A cópia de segurança está danificada: os dados de planos de treino não são válidos. Não foi alterado nada.',
    ],
    [
      'two invalid stores, listed in another order, by the first the app keeps',
      {
        app: 'workout-tracking',
        version: 1,
        stores: {
          workoutSessions: { version: 1, sessions: [{ ...workout('s', SUPINO), exercises: [{ exerciseId: 'x', sets: [{ reps: 2.5, kg: null }] }] }] },
          exercises: { version: 1, exercises: [SUPINO_EXERCISE, { id: 'other', name: 'supino ' }] },
        },
      },
      'A cópia de segurança está danificada: os dados de exercícios não são válidos. Não foi alterado nada.',
    ],
  ])('rejects %s', (_, raw, error) => {
    expect(parseBackup(raw)).toEqual({ ok: false, error })
  })

  it('imports workout plans saved before Training Splits as their split, and drops a plan that fits none instead of rejecting the file', () => {
    const v2Day = (id: string) => ({ id, name: id, exercises: [{ exerciseId: SUPINO, sets: 3, reps: { min: 8, max: 12 } }] })
    const v2Plan = (id: string, n: number) => ({ id, name: id, blocks: [{ id: `${id}-b`, name: 'Bloco A', weeks: 1, rir: [null], days: Array.from({ length: n }, (_, i) => v2Day(`${id}-${i}`)) }], start: null })
    const v2 = { version: 2, plans: [v2Plan('cinco', 5), v2Plan('quatro', 4)], activePlanId: 'cinco' }
    const data = parsed({ app: 'workout-tracking', version: 1, stores: { workoutPlans: v2 } })
    expect(data.workoutPlans.plans.map((p) => [p.id, p.split, p.blocks[0].days[0].exercises[0].role])).toEqual([['quatro', 'ul', 'main']])
    expect(data.workoutPlans.activePlanId).toBe('quatro')
  })

  it('a session brings its end feel and After-effects, which follow an Exercise merged by name', () => {
    const theirSupino = { id: 'ex-their-supino' as ExerciseId, name: 'supino' }
    const at = '2026-05-02T08:00:00'
    const theirs: WorkoutSession = {
      ...workout('ws-2', theirSupino.id),
      feel: 2,
      after: [{ date: '2026-05-02' as IsoDate, exerciseId: theirSupino.id, note: note('Ombro dói', at) }, { date: '2026-05-02' as IsoDate, exerciseId: null, note: note('Cansado', at) }],
    }
    const data = merged(page.loadAll(filled()), { ...EMPTY, exercises: [theirSupino], workoutSessions: [{ ...workout('ws-1', SUPINO), feel: 5 }, theirs] })
    expect(data.exercises).toEqual([SUPINO_EXERCISE])
    expect(data.workoutSessions.map((s) => [s.id, s.feel, s.after?.map((a) => [a.exerciseId, a.note.text])])).toEqual([
      ['ws-1', undefined, undefined],
      ['ws-2', 2, [['ex-supino', 'Ombro dói'], [null, 'Cansado']]],
    ])
  })

  it('refuses a merge that would make two incoming Exercises one, naming them, instead of dropping the sets of one', () => {
    const renamed = { id: SUPINO, name: 'Supino inclinado' }
    const theirSupino = { id: 'ex-their-supino' as ExerciseId, name: 'SUPINO' }
    const both: WorkoutSession = { ...workout('ws-2', SUPINO), exercises: [...workout('ws-2', SUPINO).exercises, ...workout('ws-2', theirSupino.id).exercises] }
    expect(mergeBackup(page.loadAll(filled()), { ...EMPTY, exercises: [renamed, theirSupino], workoutSessions: [both] })).toEqual({
      ok: false,
      error: 'Não foi possível juntar: os exercícios “Supino inclinado” e “SUPINO” do ficheiro são ambos o teu “Supino”. Não foi alterado nada.',
    })
  })

  it('refuses a merge whose rows name one of my Exercises that another Exercise of the file becomes by name', () => {
    const theirSupino = { id: 'ex-their-supino' as ExerciseId, name: 'SUPINO' }
    const both: WorkoutSession = { ...workout('ws-2', theirSupino.id), exercises: [...workout('ws-2', theirSupino.id).exercises, ...workout('ws-2', SUPINO).exercises] }
    const day = { ...PEITO_DAY, exercises: [...PEITO_DAY.exercises, { ...PEITO_DAY.exercises[0], exerciseId: theirSupino.id }] }
    const plan: WorkoutPlan = { ...PEITO, id: 'wp-2' as WorkoutPlanId, blocks: [{ ...PEITO.blocks[0], days: [day, restDay('wd-1b'), restDay('wd-1c')] }] }
    const error = 'Não foi possível juntar: os exercícios “SUPINO” e “Supino” do ficheiro são ambos o teu “Supino”. Não foi alterado nada.'
    expect(mergeBackup(page.loadAll(filled()), { ...EMPTY, exercises: [theirSupino], workoutSessions: [both] })).toEqual({ ok: false, error })
    expect(mergeBackup(page.loadAll(filled()), { ...EMPTY, exercises: [theirSupino], workoutPlans: { plans: [plan], activePlanId: null } })).toEqual({ ok: false, error })
  })

  it('merges material: new Gyms and own material by id, corrections only for Exercises the user has not corrected, and keeps the active Gym', () => {
    const GINASIO = 'gym-ginasio' as GymId
    const current = { ...page.loadAll(filled()), equipment: casaWith({ type: 'setNeeds', name: 'Planks', needs: [ELASTICOS] }) }
    const incoming: AppData = {
      ...EMPTY,
      equipment: material(
        { type: 'addGym', gymId: GINASIO, name: 'Ginásio' },
        { type: 'toggleHas', gymId: GINASIO, equipmentId: 'barbell' },
        { type: 'setNeeds', name: 'Planks', needs: ['bench'] },
        { type: 'setNeeds', name: 'Push-Ups', needs: ['bench'] },
      ),
    }
    const once = merged(current, incoming).equipment
    expect(once.gyms.map((g) => [g.name, g.has])).toEqual([
      ['Casa', []],
      ['Ginásio', ['barbell']],
    ])
    expect(once.activeGymId).toBe(CASA)
    expect([needsOf(once, 'Planks'), needsOf(once, 'Push-Ups')]).toEqual([[ELASTICOS], ['bench']])
    expect(merged({ ...current, equipment: once }, incoming).equipment).toEqual(once)
    expect(merged({ ...current, equipment: freshEquipment() }, incoming).equipment.activeGymId).toBe(GINASIO)
  })

  describe('applying is all or nothing', () => {
    const FAILED = { ok: false, error: 'Não foi possível guardar os dados: o armazenamento do navegador não tem espaço. Não foi alterado nada.' }
    const before = () => {
      const storage = filled()
      delete storage.data[STORES.exercises.key]
      return { ...storage.data }
    }
    const incoming = (): AppData => ({ ...EMPTY, exercises: [SUPINO_EXERCISE] })

    it('replace restores every key when a write throws, and keeps the copies of the old text', () => {
      const initial = before()
      const storage = fullStorage(initial)
      let refused = false
      storage.refuse = (key) => key === STORES.workoutSessions.key && !refused && (refused = true)
      expect(writeAll(page, incoming(), storage, 'replace')).toEqual(FAILED)
      const copies = Object.keys(storage.data).filter((k) => k.includes(':replaced:'))
      expect(copies.map((k) => storage.data[k])).toEqual(Object.values(initial))
      for (const k of copies) delete storage.data[k]
      expect(storage.data).toEqual(initial)
    })

    it('merge restores every key when the last write throws', () => {
      const initial = before()
      const storage = quotaStorage(initial, 4)
      expect(writeAll(page, merged(page.loadAll(storage), incoming()), storage, 'merge')).toEqual(FAILED)
      expect(storage.data).toEqual(initial)
      expect(storage.data[STORES.exercises.key]).toBeUndefined()
    })

    it('restores every key and rethrows when saving a store throws in the app\'s own code', () => {
      const initial = before()
      const storage = quotaStorage(initial, 99)
      const toJSON = () => {
        throw new TypeError('serialiser bug')
      }
      const { equipment } = page.loadAll(filled())
      const broken: AppData = { ...incoming(), equipment: { ...equipment, gyms: equipment.gyms.map((gym) => Object.assign({ ...gym }, { toJSON })) } }
      expect(() => writeAll(page, broken, storage, 'merge')).toThrow('serialiser bug')
      expect(storage.data).toEqual(initial)
    })

    it('keeps the storage-full signal on for a store whose restore the storage refuses', () => {
      const storage = fullStorage(before())
      let applyFailed = false
      storage.refuse = (key) => (key === STORES.workoutSessions.key ? !applyFailed && (applyFailed = true) : key === STORES.workoutPlans.key && applyFailed)
      expect(writeAll(page, incoming(), storage, 'merge')).toEqual({ ok: false, error: 'Não foi possível guardar os dados e também não foi possível repor os anteriores. Exporte uma cópia antes de recarregar.' })
      expect(page.saveStore(STORES.workoutSessions, [], storage)).toBe(true)
      expect(page.storageFull()).toBe(true)
    })

    it('puts back every other key and keeps the storage-full signal on when removing a store again is refused', () => {
      const initial = before()
      const storage = fullStorage(initial)
      let refused = false
      storage.refuse = (key) => key === STORES.workoutSessions.key && !refused && (refused = true)
      storage.removeItem = () => {
        throw new DOMException('denied', 'SecurityError')
      }
      expect(writeAll(page, incoming(), storage, 'merge').ok).toBe(false)
      expect({ ...storage.data, [STORES.exercises.key]: undefined }).toEqual({ ...initial, [STORES.exercises.key]: undefined })
      expect(page.storageFull()).toBe(true)
    })

    it('reports success and writes every store when nothing throws', () => {
      const storage = quotaStorage(before(), 99)
      expect(writeAll(page, incoming(), storage, 'replace')).toEqual({ ok: true })
      expect(JSON.parse(storage.data[STORES.workoutSessions.key])).toEqual({ version: 4, sessions: [] })
      expect(STORES.exercises.key in storage.data).toBe(true)
    })
  })

  describe('replacing keeps a copy of what it replaces', () => {
    const copiesOf = (data: Record<string, string>) =>
      Object.entries(data)
        .filter(([k]) => k.includes(':replaced:'))
        .map(([k, v]) => [k.slice(0, k.indexOf(':replaced:')), v])

    it('keeps the old text of every store, before writing any store', () => {
      const storage = filled()
      const old = { ...storage.data }
      const writes: string[] = []
      const write = storage.setItem
      storage.setItem = (k: string, v: string) => {
        writes.push(k)
        write(k, v)
      }
      expect(writeAll(page, { ...EMPTY, exercises: [SUPINO_EXERCISE] }, storage, 'replace')).toEqual({ ok: true })
      expect(copiesOf(storage.data)).toEqual(Object.values(STORES).map(({ key }) => [key, old[key]]))
      expect(writes.slice(0, 4).every((k) => k.includes(':replaced:'))).toBe(true)
      expect(page.loadAll(storage).equipment).toEqual(freshEquipment())
    })

    it('refuses the replace and changes no store when a copy cannot be kept, and keeps the copies already made', () => {
      const storage = fullStorage(filled().data)
      const old = { ...storage.data }
      storage.refuse = (key) => key.startsWith(`${STORES.equipment.key}:replaced:`)
      expect(writeAll(page, EMPTY, storage, 'replace')).toEqual({
        ok: false,
        error: 'Não foi possível guardar uma cópia dos dados atuais antes de os substituir: o armazenamento do navegador não tem espaço. Não foi alterado nada.',
      })
      expect(Object.values(STORES).map(({ key }) => storage.data[key])).toEqual(Object.values(STORES).map(({ key }) => old[key]))
      expect(copiesOf(storage.data)).toEqual([STORES.exercises, STORES.workoutPlans, STORES.workoutSessions].map(({ key }) => [key, old[key]]))
    })

    it('keeps no copy of a store never saved', () => {
      const storage = filled()
      delete storage.data[STORES.exercises.key]
      expect(writeAll(page, EMPTY, storage, 'replace')).toEqual({ ok: true })
      expect(copiesOf(storage.data).map(([key]) => key)).not.toContain(STORES.exercises.key)
    })

    it('keeps each distinct text once, however often it is replaced, and only the two newest per Store', () => {
      const storage = filled()
      const old = { ...storage.data }
      const incoming = page.loadAll(storage)
      expect(writeAll(page, EMPTY, storage, 'replace')).toEqual({ ok: true })
      expect(writeAll(page, incoming, storage, 'replace')).toEqual({ ok: true })
      for (const { key } of Object.values(STORES)) expect(copiesOf(storage.data)).toContainEqual([key, old[key]])
      expect(writeAll(page, EMPTY, storage, 'replace')).toEqual({ ok: true })
      const kept = copiesOf(storage.data)
      expect(kept).toHaveLength(new Set(kept.map(([key, text]) => `${key}\n${text}`)).size)
      for (const { key } of Object.values(STORES)) expect(kept.filter(([k]) => k === key).length).toBeLessThanOrEqual(2)
    })

    it('keeps no copy when merging, since a merge loses nothing', () => {
      const storage = filled()
      expect(writeAll(page, merged(page.loadAll(storage), { ...EMPTY, exercises: [{ id: 'ex-remo' as ExerciseId, name: 'Remo' }] }), storage, 'merge')).toEqual({ ok: true })
      expect(copiesOf(storage.data)).toEqual([])
    })
  })

  describe('export reports what it left out', () => {
    it('lists a store whose document does not parse, and keeps the others', () => {
      const storage = filled()
      storage.data[STORES.workoutPlans.key] = JSON.stringify({ version: 99, plans: [] })
      const { file, skipped } = exportBackup(storage, STORES)
      expect(skipped).toEqual(['workoutPlans'])
      expect(Object.keys(file.stores)).toEqual(['exercises', 'workoutSessions', 'equipment'])
    })

    it('lists corrupt JSON too, but not a store that was never saved', () => {
      expect(exportBackup(memoryStorage({ [STORES.exercises.key]: '{nope' }), STORES).skipped).toEqual(['exercises'])
      expect(exportBackup(memoryStorage(), STORES).skipped).toEqual([])
    })
  })
})
