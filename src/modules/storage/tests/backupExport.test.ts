import { describe, expect, it, vi } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { failingStorage, saveStore } from '../testing.ts'
import { exportBackupFrom, parseBackup } from '../session.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { filled, PEITO, PEITO_DAY, parsed, restDay, SUPINO_EXERCISE, workout } from './backupFixtures.ts'
import { storedSessions } from '../../workout-session/testing.ts'
import { EQUIPMENT_SCHEMA_VERSION } from '../../equipment/equipmentDocument.ts'
import type { WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'
import { ids, SUPINO } from '../../../domain/workoutFixtures.ts'
import { openOn } from './pages.ts'

describe('a session with a superset in a Backup', () => {
  it('is exported and read back with its superset', () => {
    const storage = filled()
    const page = openOn(storage)
    const row = { sets: [{ done: false as const, reps: 8, kg: 60, rir: null }] }
    const remo = { id: ids.exercise('ex-remo'), name: 'Remo' }
    const held: WorkoutSession = { ...workout('ws-3', SUPINO), exercises: [{ exerciseId: SUPINO, ...row }, { exerciseId: remo.id, ...row }], supersets: [[{ exerciseId: SUPINO, offset: 0 }, { exerciseId: remo.id, offset: 0 }]] }
    saveStore(page, 'exercises', [SUPINO_EXERCISE, remo])
    saveStore(page, 'workoutSessions', [held])
    const { file } = exportBackupFrom(storage, new Date('2026-06-01T10:00:00Z'))
    expect(parsed(JSON.parse(JSON.stringify(file))).workoutSessions).toEqual([held])
  })
})

describe('exporting a Backup with no Storage Session, as the crash page does', () => {
  it('writes every Store as stored', () => {
    const storage = filled()
    const { file, skipped } = exportBackupFrom(storage, new Date('2026-06-01T10:00:00Z'))
    expect(skipped).toEqual([])
    expect([file.app, file.version, file.exportedAt]).toEqual(['workout-tracking', 1, '2026-06-01T10:00:00.000Z'])
    expect(file.stores).toEqual({
      exercises: JSON.parse(storage.data[STORE_ADDRESS.exercises]),
      workoutPlans: JSON.parse(storage.data[STORE_ADDRESS.workoutPlans]),
      workoutSessions: JSON.parse(storage.data[STORE_ADDRESS.workoutSessions]),
      equipment: JSON.parse(storage.data[STORE_ADDRESS.equipment]),
      settings: JSON.parse(storage.data[STORE_ADDRESS.settings]),
    })
  })

  it('leaves out each Store the browser refuses to read and names it in Portuguese', () => {
    const sessions = JSON.stringify(storedSessions([]))
    const storage = failingStorage({ [STORE_ADDRESS.equipment]: `{"version":${EQUIPMENT_SCHEMA_VERSION}}`, [STORE_ADDRESS.workoutSessions]: sessions })
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const equipmentError = storage.failRead(STORE_ADDRESS.equipment, 'always')
    const exercisesError = storage.failRead(STORE_ADDRESS.exercises, 'always')
    const { file, skipped } = exportBackupFrom(storage, new Date())
    expect(skipped).toEqual(['exercícios', 'material'])
    expect(file.stores).toEqual({ workoutSessions: JSON.parse(sessions) })
    expect(logged.mock.calls).toEqual([
      [`Reading ${STORE_ADDRESS.exercises} failed`, exercisesError],
      [`Reading ${STORE_ADDRESS.equipment} failed`, equipmentError],
    ])
    logged.mockRestore()
  })

  it('leaves out Workout Plans of a version Treino no longer converts, as it does an unreadable Store', () => {
    const sessions = JSON.stringify(storedSessions([]))
    const storage = memoryStorage({ [STORE_ADDRESS.workoutPlans]: JSON.stringify({ version: 4, plans: [{ id: 'x' }], activePlanId: 'x' }), [STORE_ADDRESS.workoutSessions]: sessions })
    const { file, skipped } = exportBackupFrom(storage, new Date())
    expect(skipped).toEqual(['planos de treino'])
    expect(file.stores).toEqual({ workoutSessions: JSON.parse(sessions) })
  })
})

describe('exporting Workout Plans and Workout Sessions that name an Exercise the Backup would lack', () => {
  const withExercises = (text: string) => ({ ...filled().data, [STORE_ADDRESS.exercises]: text })
  const noExercises = JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: [] })

  it.each([
    ['the Exercises Store lacks the Exercise', () => memoryStorage(withExercises(noExercises)), ['planos de treino', 'treinos'], ['exercises', 'equipment', 'settings']],
    [
      'the browser refuses to read the Exercises Store',
      () => {
        const storage = failingStorage(filled().data)
        storage.failRead(STORE_ADDRESS.exercises, 'always')
        return storage
      },
      ['exercícios', 'planos de treino', 'treinos'],
      ['equipment', 'settings'],
    ],
    ['the Exercises Store holds corrupt JSON', () => memoryStorage(withExercises('{"version":')), ['exercícios', 'planos de treino', 'treinos'], ['equipment', 'settings']],
  ])('when %s, leaves them out and names them, so the file imports', (_case, make, names, kept) => {
    const storage = make()
    const before = { ...storage.data }
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { file, skipped } = exportBackupFrom(storage, new Date())
    expect(skipped).toEqual(names)
    expect(Object.keys(file.stores)).toEqual(kept)
    expect(parseBackup(JSON.parse(JSON.stringify(file))).ok).toBe(true)
    expect(storage.data).toEqual(before)
  })
})

describe('a Workout Day’s planned Cardio in a Backup', () => {
  it('a Backup carries it, and restoring it brings it back', () => {
    const cardio = { minutes: 20, at: 1 }
    const plan: WorkoutPlan = { ...PEITO, blocks: [{ ...PEITO.blocks[0], days: [{ ...PEITO_DAY, cardio }, restDay('wd-1b'), restDay('wd-1c')] }] }
    const storage = memoryStorage({})
    saveStore(openOn(storage), 'exercises', [SUPINO_EXERCISE])
    saveStore(openOn(storage), 'workoutPlans', { plans: [plan], activePlanId: PEITO.id })
    const { file } = exportBackupFrom(storage, new Date('2026-06-01T10:00:00Z'))
    const target = memoryStorage({})
    expect(openOn(target).restore(parsed(JSON.parse(JSON.stringify(file))), 'replace')).toEqual({ ok: true })
    expect(openOn(target).loadAll().workoutPlans.plans[0].blocks[0].days[0].cardio).toEqual(cardio)
  })
})

describe('a Workout Day’s superset in a Backup', () => {
  it('a Backup carries it, and restoring it brings it back', () => {
    const remo = { id: ids.exercise('ex-remo'), name: 'Remo' }
    const planned = { exerciseId: remo.id, role: 'main' as const, sets: 3, reps: { min: 8, max: 12 } }
    const day = { ...PEITO_DAY, exercises: [...PEITO_DAY.exercises, planned], supersets: [[SUPINO, remo.id]] }
    const plan: WorkoutPlan = { ...PEITO, blocks: [{ ...PEITO.blocks[0], days: [day, restDay('wd-1b'), restDay('wd-1c')], runs: [...PEITO.blocks[0].runs, { exerciseId: remo.id, weeks: null, since: PEITO.blocks[0].runs[0].since }] }] }
    const storage = memoryStorage({})
    saveStore(openOn(storage), 'exercises', [SUPINO_EXERCISE, remo])
    saveStore(openOn(storage), 'workoutPlans', { plans: [plan], activePlanId: PEITO.id })
    const { file } = exportBackupFrom(storage, new Date('2026-06-01T10:00:00Z'))
    const target = memoryStorage({})
    expect(openOn(target).restore(parsed(JSON.parse(JSON.stringify(file))), 'replace')).toEqual({ ok: true })
    expect(openOn(target).loadAll().workoutPlans.plans[0].blocks[0].days[0].supersets).toEqual([[SUPINO, remo.id]])
  })
})
