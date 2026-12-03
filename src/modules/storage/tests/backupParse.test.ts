import { describe, expect, it, vi } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { parseBackup } from '../session.ts'
import { SUPINO } from '../../../domain/workoutFixtures.ts'
import { openOn } from './pages.ts'
import { filled, parsed, PEITO, SUPINO_EXERCISE, workout } from './backupFixtures.ts'

describe('exporting and parsing a Backup', () => {
  it('round-trips every store through export and parse', () => {
    const storage = filled()
    const page = openOn(storage)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-06-01T10:00:00Z'))
    const { file, skipped } = page.exportBackup()
    vi.useRealTimers()
    expect(skipped).toEqual([])
    expect([file.app, file.version, file.exportedAt]).toEqual(['workout-tracking', 1, '2026-06-01T10:00:00.000Z'])
    expect(file.stores.workoutSessions).toEqual(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions]))
    const data = parsed(JSON.parse(JSON.stringify(file)))
    expect(data).toEqual(page.loadAll())
  })

  it('leaves out stores that are missing and accepts them missing', () => {
    const { file } = openOn(memoryStorage()).exportBackup()
    expect(file.stores).toEqual({})
    expect(parsed(file)).toEqual(openOn(memoryStorage()).loadAll())
  })

  it('imports a Backup from before the Apple Watch was removed, ignoring its watch stores', () => {
    const { file } = openOn(filled()).exportBackup()
    const old = { ...file, stores: { ...file.stores, health: { version: 1, samples: [{ date: '2026-05-01', metric: 'steps', value: 8123 }] }, watchWorkouts: { version: 1, workouts: [] } } }
    const data = parsed(old)
    expect(Object.keys(data)).toEqual(['exercises', 'workoutPlans', 'workoutSessions', 'equipment'])
    expect(data).toEqual(openOn(filled()).loadAll())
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
      const storage = filled()
      storage.data[STORE_ADDRESS.workoutPlans] = JSON.stringify({ version: 99, plans: [] })
      const { file, skipped } = openOn(storage).exportBackup()
      expect(skipped).toEqual(['planos de treino'])
      expect(Object.keys(file.stores)).toEqual(['exercises', 'workoutSessions', 'equipment'])
    })

    it('lists corrupt JSON too, but not a store that was never saved', () => {
      expect(openOn(memoryStorage({ [STORE_ADDRESS.exercises]: '{nope' })).exportBackup().skipped).toEqual(['exercícios'])
      expect(openOn(memoryStorage()).exportBackup().skipped).toEqual([])
    })
  })
})
