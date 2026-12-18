import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_PROGRESSION } from '../../../domain/progression.ts'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { parseBackup } from '../session.ts'
import { SUPINO, newerVersion } from '../../../domain/workoutFixtures.ts'
import { openOn } from './pages.ts'
import { filled, parsed, PEITO, SUPINO_EXERCISE, workout } from './backupFixtures.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'
import { SETTINGS_SCHEMA_VERSION } from '../../settings/settings.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'

describe('exporting and parsing a Backup', () => {
  it('round-trips every store through export and parse', () => {
    const storage = filled()
    const page = openOn(storage)
    const { file, skipped } = page.exportBackup(new Date('2026-06-01T10:00:00Z'))
    expect(skipped).toEqual([])
    expect([file.app, file.version, file.exportedAt]).toEqual(['workout-tracking', 1, '2026-06-01T10:00:00.000Z'])
    expect(file.stores.workoutSessions).toEqual(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions]))
    const data = parsed(JSON.parse(JSON.stringify(file)))
    expect(data).toEqual(page.loadAll())
  })

  it('restores a Backup whose sessions are version 4 into the current version, with no reason', () => {
    const exercise = { exerciseId: 'e1', sets: [{ done: true, kg: 60, reps: 8, rir: 2 }], target: { kg: 60, reps: 8, rir: 2 } }
    const session = { id: 's1', date: '2026-10-06', workoutDayId: null, exercises: [exercise] }
    const data = parsed({ app: 'workout-tracking', version: 1, stores: { exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e1', name: 'Supino' }] }, workoutSessions: { version: 4, sessions: [session] } } })
    const storage = memoryStorage({})
    expect(openOn(storage).restore(data, 'replace')).toEqual({ ok: true })
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [session] })
  })

  it('restores a Backup whose sessions are version 7, each set keeping its RIR as its own', () => {
    const exercise = { exerciseId: 'e1', sets: [{ done: true, kg: 60, reps: 8, rir: 2 }, { done: true, kg: 60, reps: 8, rir: null }] }
    const session = { id: 's1', date: '2026-10-06', workoutDayId: null, exercises: [exercise] }
    const data = parsed({ app: 'workout-tracking', version: 1, stores: { exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e1', name: 'Supino' }] }, workoutSessions: { version: 7, sessions: [session] } } })
    const storage = memoryStorage({})
    expect(openOn(storage).restore(data, 'replace')).toEqual({ ok: true })
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [session] })
  })

  it('round-trips a Backup whose sessions hold an Exercise RIR', () => {
    const exercise = { exerciseId: 'e1', sets: [{ done: true, kg: 60, reps: 8, rir: null }], rir: 2 }
    const session = { id: 's1', date: '2026-10-06', workoutDayId: null, exercises: [exercise] }
    const stores = { exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e1', name: 'Supino' }] }, workoutSessions: { version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [session] } }
    const storage = memoryStorage({})
    const page = openOn(storage)
    expect(page.restore(parsed({ app: 'workout-tracking', version: 1, stores }), 'replace')).toEqual({ ok: true })
    expect(page.exportBackup(new Date('2026-06-01T10:00:00Z')).file.stores.workoutSessions).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [session] })
  })

  it.each(['replace', 'merge'] as const)('restores a Backup whose sessions are version 8 into the current version with no pain (%s)', (mode) => {
    const exercise = { exerciseId: 'e1', sets: [{ done: true, kg: 60, reps: 8, rir: null }], rir: 2, pain: 7 }
    const session = { id: 's1', date: '2026-10-06', workoutDayId: null, exercises: [exercise] }
    const data = parsed({ app: 'workout-tracking', version: 1, stores: { exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e1', name: 'Supino' }] }, workoutSessions: { version: 8, sessions: [session] } } })
    const storage = memoryStorage({})
    expect(openOn(storage).restore(data, mode)).toEqual({ ok: true })
    const { pain: _pain, ...withoutPain } = exercise
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [{ ...session, exercises: [withoutPain] }] })
  })

  it('round-trips a Backup whose sessions hold a pain score and a lower-load mark', () => {
    const exercise = { exerciseId: 'e1', sets: [{ done: true, kg: 60, reps: 8, rir: null }], pain: 7, lowerLoad: true }
    const session = { id: 's1', date: '2026-10-06', workoutDayId: null, exercises: [exercise] }
    const stores = { exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e1', name: 'Supino' }] }, workoutSessions: { version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [session] } }
    const storage = memoryStorage({})
    const page = openOn(storage)
    expect(page.restore(parsed({ app: 'workout-tracking', version: 1, stores }), 'replace')).toEqual({ ok: true })
    expect(page.exportBackup(new Date('2026-06-01T10:00:00Z')).file.stores.workoutSessions).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [session] })
  })

  it('leaves out stores that are missing and accepts them missing', () => {
    const { file } = openOn(memoryStorage({})).exportBackup(new Date())
    expect(file.stores).toEqual({})
    expect(parsed(file)).toEqual(openOn(memoryStorage({})).loadAll())
  })

  it('imports a Backup from before the Apple Watch was removed, ignoring its watch stores', () => {
    const { file } = openOn(filled()).exportBackup(new Date())
    const old = { ...file, stores: { ...file.stores, health: { version: 1, samples: [{ date: '2026-05-01', metric: 'steps', value: 8123 }] }, watchWorkouts: { version: 1, workouts: [] } } }
    const data = parsed(old)
    expect(Object.keys(data)).toEqual(['exercises', 'workoutPlans', 'workoutSessions', 'equipment', 'settings'])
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
      'two exercises with one id',
      { app: 'workout-tracking', version: 1, stores: { exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: [SUPINO_EXERCISE, { ...SUPINO_EXERCISE, name: 'Remo' }] } } },
      'A cópia de segurança está danificada: os dados de exercícios não são válidos. Não foi alterado nada.',
    ],
    [
      'an active plan that is not there',
      { app: 'workout-tracking', version: 1, stores: { workoutPlans: { version: WORKOUT_PLANS_SCHEMA_VERSION, plans: [PEITO], activePlanId: 'gone' } } },
      'A cópia de segurança está danificada: os dados de planos de treino não são válidos. Não foi alterado nada.',
    ],
    [
      'Workout Plans older than version 5',
      { app: 'workout-tracking', version: 1, stores: { workoutPlans: { version: 4, plans: [], activePlanId: null } } },
      'A cópia de segurança está danificada: os dados de planos de treino não são válidos. Não foi alterado nada.',
    ],
    [
      'an invalid store before one that names an Exercise it lacks',
      { app: 'workout-tracking', version: 1, stores: { workoutPlans: { version: WORKOUT_PLANS_SCHEMA_VERSION, plans: [PEITO], activePlanId: PEITO.id }, settings: { version: SETTINGS_SCHEMA_VERSION, rest: {}, sound: true } } },
      'A cópia de segurança está danificada: os dados de definições não são válidos. Não foi alterado nada.',
    ],
    [
      'a rest length off the 15 s step',
      { app: 'workout-tracking', version: 1, stores: { settings: { version: SETTINGS_SCHEMA_VERSION, rest: { main: 100, secondary: 120, isolation: 90, abs: 60 }, sound: true } } },
      'A cópia de segurança está danificada: os dados de definições não são válidos. Não foi alterado nada.',
    ],
    [
      'two invalid stores, listed in another order, by the first the app keeps',
      {
        app: 'workout-tracking',
        version: 1,
        stores: {
          workoutSessions: { version: 1, sessions: [{ ...workout('s', SUPINO), exercises: [{ exerciseId: 'x', sets: [{ reps: 2.5, kg: null }] }] }] },
          exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: [SUPINO_EXERCISE, { ...SUPINO_EXERCISE, name: 'Remo' }] },
        },
      },
      'A cópia de segurança está danificada: os dados de exercícios não são válidos. Não foi alterado nada.',
    ],
  ])('rejects %s', (_, raw, error) => {
    expect(parseBackup(raw)).toEqual({ ok: false, error })
  })

  it('reads a Backup file whose settings are version 1 as automatic rest on', () => {
    const V1 = 1
    const settings = { version: V1, rest: { main: 240, secondary: 120, isolation: 90, abs: 60 }, sound: false }
    const read = parseBackup({ app: 'workout-tracking', version: 1, stores: { settings } })
    expect(read.ok && read.value.settings).toEqual({ rest: { main: 240, secondary: 120, isolation: 90, abs: 60 }, sound: false, automaticRest: true, progression: DEFAULT_PROGRESSION })
  })

  it('logs nothing for a Backup file with a refused store', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const settings = { version: SETTINGS_SCHEMA_VERSION, rest: { main: 100, secondary: 120, isolation: 90, abs: 60 }, sound: true }
    expect(parseBackup({ app: 'workout-tracking', version: 1, stores: { settings } }).ok).toBe(false)
    expect(log).not.toHaveBeenCalled()
  })

  describe('export reports what it left out', () => {
    it('lists a store whose document does not parse, and keeps the others', () => {
      const storage = filled()
      storage.data[STORE_ADDRESS.workoutPlans] = JSON.stringify({ version: newerVersion(WORKOUT_PLANS_SCHEMA_VERSION), plans: [] })
      const { file, skipped } = openOn(storage).exportBackup(new Date())
      expect(skipped).toEqual(['planos de treino'])
      expect(Object.keys(file.stores)).toEqual(['exercises', 'workoutSessions', 'equipment', 'settings'])
    })

    it('lists corrupt JSON too, but not a store that was never saved', () => {
      expect(openOn(memoryStorage({ [STORE_ADDRESS.exercises]: '{nope' })).exportBackup(new Date()).skipped).toEqual(['exercícios'])
      expect(openOn(memoryStorage({})).exportBackup(new Date()).skipped).toEqual([])
    })
  })
})
