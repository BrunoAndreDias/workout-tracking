import { describe, expect, it } from 'vitest'
import { loggedCounts } from './workouts.ts'
import { lastDoneSets, lastLogged, recentSessions } from './sessions.ts'
import type { IsoDate } from './types.ts'
import { SUPINO, date, done, session, HISTORY } from './workoutFixtures.ts'
import type { WorkoutSession } from './workouts.ts'

const lastTwoDone = (sessions: readonly WorkoutSession[], on: IsoDate) => lastLogged(sessions, SUPINO, on).done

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

  it('reads the two latest sessions with done sets, newest first, skipping one with none done', () => {
    const [last, before] = lastTwoDone(HISTORY, date('2026-10-06'))
    expect(last?.sets).toEqual([done(7, 62.5, 2), done(7, 62.5, 2)])
    expect(before?.sets).toEqual([done(8, 60), done(7, 60)])
    expect(lastTwoDone(HISTORY, date('2026-10-02'))).toEqual([{ sets: [done(8, 60), done(7, 60)], aimed: null }, null])
  })

  it('reads two sessions on the same date in the order they were logged, the later first', () => {
    const sameDay = [session('a', '2026-10-03', [{ exerciseId: SUPINO, sets: [done(5, null)] }]), session('b', '2026-10-03', [{ exerciseId: SUPINO, sets: [done(6, null)] }]), session('c', '2026-10-01', [{ exerciseId: SUPINO, sets: [done(4, null)] }])]
    expect(lastTwoDone(sameDay, date('2026-10-04')).map((d) => d?.sets)).toEqual([[done(6, null)], [done(5, null)]])
  })

  it('lists the sessions one to three days before a date, newest first', () => {
    expect(recentSessions(HISTORY, date('2026-10-06')).map((s) => s.id)).toEqual(['s3', 's2'])
    expect(recentSessions(HISTORY, date('2026-10-04')).map((s) => s.id)).toEqual(['s2', 's1'])
    expect(recentSessions(HISTORY, date('2026-10-05')).map((s) => s.id)).toEqual(['s2'])
  })

  it('counts only done sets', () => {
    expect(loggedCounts(HISTORY[1])).toEqual({ exercises: 1, sets: 2 })
    expect(loggedCounts(HISTORY[2])).toEqual({ exercises: 0, sets: 0 })
  })
})
