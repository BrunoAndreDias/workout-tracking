import { beforeEach, describe, expect, it } from 'vitest'
import { memoryStorage } from '../memoryStorage.ts'
import { createStorageSession, exportBackup, parseBackup, STORES } from '../session.ts'
import type { StorageSession } from '../session.ts'
import { SUPINO } from '../../../domain/workoutFixtures.ts'
import { filled, parsed, PEITO, SUPINO_EXERCISE, workout } from './backupFixtures.ts'

let page: StorageSession
beforeEach(() => {
  page = createStorageSession()
})

describe('exporting and parsing a Backup', () => {
  it('round-trips every store through export and parse', () => {
    const storage = filled(page)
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
    const { file } = exportBackup(filled(page), STORES)
    const old = { ...file, stores: { ...file.stores, health: { version: 1, samples: [{ date: '2026-05-01', metric: 'steps', value: 8123 }] }, watchWorkouts: { version: 1, workouts: [] } } }
    const data = parsed(old)
    expect(Object.keys(data)).toEqual(['exercises', 'workoutPlans', 'workoutSessions', 'equipment'])
    expect(data).toEqual(page.loadAll(filled(page)))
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

  describe('export reports what it left out', () => {
    it('lists a store whose document does not parse, and keeps the others', () => {
      const storage = filled(page)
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
