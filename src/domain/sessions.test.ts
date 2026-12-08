import { describe, expect, it } from 'vitest'
import { loggedCounts } from './workouts.ts'
import { lastDoneSets, recentSessions, startSession } from './sessions.ts'
import { SUPINO, REMO, date, done, pending, session, PEITO, HISTORY, ids } from './workoutFixtures.ts'

describe('sessions', () => {
  it('reads the done sets of the latest earlier session that has any, and the RIR it aimed at', () => {
    expect(lastDoneSets(HISTORY, SUPINO, date('2026-10-06'))).toEqual({ sets: [done(7, 62.5, 2), done(7, 62.5, 2)], aimed: { min: 2, max: 2, light: false } })
    expect(lastDoneSets(HISTORY, SUPINO, date('2026-10-02'))).toEqual({ sets: [done(8, 60), done(7, 60)], aimed: null })
    expect(lastDoneSets(HISTORY, SUPINO, date('2026-09-30'))).toBe(null)
  })

  it('on the same date, the session logged last wins', () => {
    const sameDay = [...HISTORY, session('s5', '2026-10-03', [{ exerciseId: SUPINO, sets: [done(12, null)] }])]
    expect(lastDoneSets(sameDay, SUPINO, date('2026-10-04'))?.sets).toEqual([done(12, null)])
  })

  it('lists the sessions one to three days before a date, newest first', () => {
    expect(recentSessions(HISTORY, date('2026-10-06')).map((s) => s.id)).toEqual(['s3', 's2'])
    expect(recentSessions(HISTORY, date('2026-10-04')).map((s) => s.id)).toEqual(['s2', 's1'])
    expect(recentSessions(HISTORY, date('2026-10-05')).map((s) => s.id)).toEqual(['s2'])
  })

  it('a session from a Workout Day fills each planned set, pending, with the suggestion, and keeps it as the target with its reason', () => {
    expect(startSession(ids.session('new'), date('2026-10-06'), PEITO, [{ exerciseId: SUPINO, target: { kg: 62.5, reps: 8, rir: 2 }, reason: 'Última: 62,5 kg × 7 · alvo 2. Faz 8.' }])).toEqual({
      id: 'new',
      date: '2026-10-06',
      workoutDayId: 'd-peito',
      exercises: [
        { exerciseId: SUPINO, sets: Array(4).fill(pending(8, 62.5)), target: { kg: 62.5, reps: 8, rir: 2 }, reason: 'Última: 62,5 kg × 7 · alvo 2. Faz 8.' },
        { exerciseId: REMO, sets: [pending(null, null), pending(null, null)] },
      ],
    })
  })

  it('a session from a day with a Cardio gets it pending at the planned minutes, in the same place', () => {
    const day = { ...PEITO, cardio: { minutes: 25, at: 1 } }
    expect(startSession(ids.session('c'), date('2026-10-06'), day, []).cardio).toEqual({ done: false, minutes: 25, at: 1 })
    expect(startSession(ids.session('c'), date('2026-10-06'), PEITO, [])).not.toHaveProperty('cardio')
  })

  it('a blank session starts with no exercises', () => {
    expect(startSession(ids.session('b'), date('2026-10-06'), null, [])).toEqual({ id: 'b', date: '2026-10-06', workoutDayId: null, exercises: [] })
  })

  it('counts only done sets', () => {
    expect(loggedCounts(HISTORY[1])).toEqual({ exercises: 1, sets: 2 })
    expect(loggedCounts(HISTORY[2])).toEqual({ exercises: 0, sets: 0 })
  })
})
