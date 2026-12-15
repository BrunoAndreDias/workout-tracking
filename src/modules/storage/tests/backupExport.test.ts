import { describe, expect, it, vi } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { failingStorage } from '../testing.ts'
import { exportBackupFrom } from '../session.ts'
import { filled, PEITO, PEITO_DAY, parsed, restDay, SUPINO_EXERCISE } from './backupFixtures.ts'
import { storedSessions } from '../../workout-session/testing.ts'
import { EQUIPMENT_SCHEMA_VERSION } from '../../equipment/equipmentDocument.ts'
import type { WorkoutPlan } from '../../../domain/workouts.ts'
import { openOn } from './pages.ts'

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

describe('a Workout Day’s planned Cardio in a Backup', () => {
  it('a Backup carries it, and restoring it brings it back', () => {
    const cardio = { minutes: 20, at: 1 }
    const plan: WorkoutPlan = { ...PEITO, blocks: [{ ...PEITO.blocks[0], days: [{ ...PEITO_DAY, cardio }, restDay('wd-1b'), restDay('wd-1c')] }] }
    const storage = memoryStorage({})
    openOn(storage).saveStore('exercises', [SUPINO_EXERCISE])
    openOn(storage).saveStore('workoutPlans', { plans: [plan], activePlanId: PEITO.id })
    const { file } = exportBackupFrom(storage, new Date('2026-06-01T10:00:00Z'))
    const target = memoryStorage({})
    expect(openOn(target).restore(parsed(JSON.parse(JSON.stringify(file))), 'replace')).toEqual({ ok: true })
    expect(openOn(target).loadAll().workoutPlans.plans[0].blocks[0].days[0].cardio).toEqual(cardio)
  })
})
