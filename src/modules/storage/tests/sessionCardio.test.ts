import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { exportBackupFrom } from '../session.ts'
import { done, session, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'
import { parsed } from './backupFixtures.ts'
import { openOn, storedExercises } from './pages.ts'
import { saveStore } from '../testing.ts'

const LIFT = { exerciseId: SUPINO, sets: [done(8, 60)] }
const PLAIN = session('s1', '2026-10-06', [LIFT])
const WITH_CARDIO: WorkoutSession = { ...PLAIN, cardio: { done: true, minutes: 25, at: 1 } }

describe('a Workout Session’s Cardio in the sessions document', () => {
  it('is saved at the current version and reads back', () => {
    const storage = memoryStorage(storedExercises(SUPINO))
    const page = openOn(storage)
    saveStore(page, 'workoutSessions', [WITH_CARDIO])
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions])).toMatchObject({ version: WORKOUT_SESSIONS_SCHEMA_VERSION })
    expect(page.loadAll().workoutSessions).toEqual([WITH_CARDIO])
  })


  it('a Backup carries it, and restoring it brings it back', () => {
    const storage = memoryStorage(storedExercises(SUPINO))
    saveStore(openOn(storage), 'workoutSessions', [WITH_CARDIO])
    const { file } = exportBackupFrom(storage, new Date('2026-06-01T10:00:00Z'))
    const target = memoryStorage({})
    expect(openOn(target).restore(parsed(JSON.parse(JSON.stringify(file))), 'replace')).toEqual({ ok: true })
    expect(openOn(target).loadAll().workoutSessions[0].cardio).toEqual(WITH_CARDIO.cardio)
  })
})
