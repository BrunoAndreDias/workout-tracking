import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { parseWorkoutSessions } from '../../../domain/workoutStorage.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { exportBackupFrom } from '../session.ts'
import { done, session, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'
import { SUPINO_EXERCISE, parsed } from './backupFixtures.ts'
import { openOn } from './pages.ts'

const LIFT = { exerciseId: SUPINO, sets: [done(8, 60)] }
const PLAIN = session('s1', '2026-10-06', [LIFT])
const WITH_CARDIO: WorkoutSession = { ...PLAIN, cardio: { done: true, minutes: 25, at: 1 } }
const doc = (version: number, s: object) => ({ version, sessions: [s] })
const withCardio = (cardio: unknown) => doc(6, { ...PLAIN, cardio })

describe('a Workout Session’s Cardio in the sessions document', () => {
  it('is saved at version 6 and reads back', () => {
    const storage = memoryStorage()
    const page = openOn(storage)
    page.saveStore('workoutSessions', [WITH_CARDIO])
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions])).toMatchObject({ version: 6 })
    expect(page.loadAll().workoutSessions).toEqual([WITH_CARDIO])
  })

  it('reads a pending Cardio with no minutes, and one at 0', () => {
    expect(parseWorkoutSessions(withCardio({ done: false, minutes: null, at: 0 }))?.[0].cardio).toEqual({ done: false, minutes: null, at: 0 })
    expect(parseWorkoutSessions(withCardio({ done: true, minutes: 0, at: 1 }))?.[0].cardio).toEqual({ done: true, minutes: 0, at: 1 })
  })

  it('a version 5 session loads unchanged, with no Cardio, and ignores a cardio key there', () => {
    expect(parseWorkoutSessions(doc(5, PLAIN))).toEqual([PLAIN])
    expect(parseWorkoutSessions(doc(5, WITH_CARDIO))?.[0]).not.toHaveProperty('cardio')
  })

  it('a version 5 build, which knows no Cardio, refuses the version 6 document, as this one refuses version 7', () => {
    expect(parseWorkoutSessions(doc(7, PLAIN))).toBeNull()
  })

  it.each([
    ['a done Cardio with no minutes', { done: true, minutes: null, at: 0 }],
    ['a fraction of a minute', { done: false, minutes: 2.5, at: 0 }],
    ['negative minutes', { done: false, minutes: -1, at: 0 }],
    ['text minutes', { done: false, minutes: '20', at: 0 }],
    ['no done', { minutes: 20, at: 0 }],
    ['a place past the last row', { done: false, minutes: 20, at: 2 }],
    ['no place', { done: false, minutes: 20 }],
    ['null', null],
  ])('refuses the document for %s', (_, cardio) => {
    expect(parseWorkoutSessions(withCardio(cardio))).toBeNull()
  })

  it('a Backup carries it, and restoring it brings it back', () => {
    const storage = memoryStorage()
    openOn(storage).saveStore('workoutSessions', [WITH_CARDIO])
    const { file } = exportBackupFrom(storage, new Date('2026-06-01T10:00:00Z'))
    const target = memoryStorage()
    expect(openOn(target).restore({ ...parsed(JSON.parse(JSON.stringify(file))), exercises: [SUPINO_EXERCISE] }, 'replace')).toEqual({ ok: true })
    expect(openOn(target).loadAll().workoutSessions[0].cardio).toEqual(WITH_CARDIO.cardio)
  })
})
