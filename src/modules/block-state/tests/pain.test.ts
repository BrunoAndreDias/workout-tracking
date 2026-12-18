import { describe, expect, it } from 'vitest'
import { DEFAULT_PROGRESSION } from '../../../domain/progression.ts'
import { block, cycle, date, done, ids, pending, planned, REMO, session, SQUAT, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { LoggedSet, SessionExercise, WorkoutSession } from '../../../domain/workouts.ts'
import { painStates } from '../index.ts'

const UPPER = ids.day('u1')
const LOWER = ids.day('u2')
const plan = cycle('2026-10-05', [
  block('A', 12, [
    { id: UPPER, name: 'Upper', exercises: [planned(SUPINO, 'main'), planned(REMO, 'secondary')] },
    { id: LOWER, name: 'Lower', exercises: [planned(SUPINO, 'main')] },
    { id: ids.day('u3'), name: 'Full', exercises: [] },
  ]),
], 'A')

type Logged = Partial<Pick<SessionExercise, 'pain' | 'lowerLoad'>> & { readonly sets?: readonly LoggedSet[] }

const on = (id: string, day: string, exercise: Logged, exerciseId = SUPINO): WorkoutSession => session(id, day, [{ exerciseId, sets: [done(8, 60)], ...exercise }])
const pains = (sessions: WorkoutSession[], today = '2026-10-20') => painStates(plan, sessions, date(today), DEFAULT_PROGRESSION.bands)

describe('pain on the Exercises of the current block', () => {
  it('flags an Exercise whose latest session has pain above 5, with no review after one session', () => {
    expect(pains([on('s1', '2026-10-15', { pain: 6 })])).toEqual([{ exerciseId: SUPINO, pain: 6, review: null }])
  })

  it('flags nothing at 5 or less, or once a later session logs no score', () => {
    expect(pains([on('s1', '2026-10-15', { pain: 5 })])).toEqual([])
    expect(pains([on('s1', '2026-10-13', { pain: 8 }), on('s2', '2026-10-15', {})])).toEqual([])
    expect(pains([on('s1', '2026-10-13', { pain: 8 }), on('s2', '2026-10-15', { pain: 3 })])).toEqual([])
  })

  it('reviews an Exercise mid-block after two sessions in a row with pain above 5, Principal included, on every day that plans it', () => {
    const sessions = [on('s1', '2026-10-13', { pain: 7 }), on('s2', '2026-10-15', { pain: 6 })]
    expect(pains(sessions)).toEqual([{ exerciseId: SUPINO, pain: 6, review: { blockId: ids.block('A'), dayIds: [UPPER, LOWER], sessionId: ids.session('s2'), canLower: true } }])
  })

  it('counts a session that stopped before any set, and ignores one that only opened the Exercise', () => {
    const stopped = on('s2', '2026-10-15', { sets: [pending(8, 60)], pain: 7 })
    const opened = on('s3', '2026-10-16', { sets: [pending(8, 60)] })
    expect(pains([on('s1', '2026-10-13', { pain: 7 }), stopped, opened])[0]?.review?.sessionId).toBe(ids.session('s2'))
  })

  it('drops the review once "Baixar carga" marks the latest session, keeping the flag', () => {
    const sessions = [on('s1', '2026-10-13', { pain: 7 }), on('s2', '2026-10-15', { pain: 6, lowerLoad: true })]
    expect(pains(sessions)).toEqual([{ exerciseId: SUPINO, pain: 6, review: null }])
  })

  it('offers no lower load for a bodyweight Exercise', () => {
    const body = (id: string, day: string) => on(id, day, { sets: [done(8, null)], pain: 7 })
    expect(pains([body('s1', '2026-10-13'), body('s2', '2026-10-15')])[0]?.review?.canLower).toBe(false)
  })

  it('is judged as of today, so a later low score clears the review whatever earlier date is viewed', () => {
    const sessions = [on('mon', '2026-10-12', { pain: 7 }), on('tue', '2026-10-13', { pain: 7 }), on('fri', '2026-10-16', { pain: 2 })]
    expect(pains(sessions, '2026-10-17')).toEqual([])
    expect(pains(sessions, '2026-10-14')[0]?.review?.sessionId).toBe(ids.session('tue'))
  })

  it('judges a past block by today\'s: an Exercise swapped out is left out, and a row names the current block for its swap', () => {
    const twoBlocks = cycle('2026-10-05', [
      block('A', 1, [{ id: UPPER, name: 'Upper', exercises: [planned(SUPINO, 'main'), planned(REMO, 'secondary')] }, { id: LOWER, name: 'Lower', exercises: [] }, { id: ids.day('u3'), name: 'Full', exercises: [] }]),
      block('B', 4, [{ id: ids.day('b1'), name: 'Upper', exercises: [planned(REMO, 'secondary')] }, { id: ids.day('b2'), name: 'Lower', exercises: [] }, { id: ids.day('b3'), name: 'Full', exercises: [] }]),
    ], 'A')
    const both = (id: string, day: string) => session(id, day, [{ exerciseId: SUPINO, sets: [done(8, 60)], pain: 7 }, { exerciseId: REMO, sets: [done(8, 50)], pain: 7 }])
    const rows = painStates(twoBlocks, [both('mon', '2026-10-05'), both('wed', '2026-10-07')], date('2026-10-14'), DEFAULT_PROGRESSION.bands)
    expect(rows.map((p) => [p.exerciseId, p.review?.blockId, p.review?.dayIds])).toEqual([[REMO, ids.block('B'), [ids.day('b1')]]])
  })

  it('leaves out an Exercise the block does not plan, which still gets the hold', () => {
    expect(pains([on('s1', '2026-10-13', { pain: 7 }, SQUAT), on('s2', '2026-10-15', { pain: 7 }, SQUAT)])).toEqual([])
  })
})

describe('offering Baixar carga', () => {
  const twice = (kg: number) => [on('s1', '2026-10-13', { sets: [done(8, kg)], pain: 6 }), on('s2', '2026-10-15', { sets: [done(8, kg)], pain: 6 })]
  const canLower = (kg: number, bands: readonly { from: number; step: number }[]) => painStates(plan, twice(kg), date('2026-10-20'), bands)[0]?.review?.canLower

  it('offers it when a one-step drop of the band of the load stays above 0 kg', () => {
    expect(canLower(60, DEFAULT_PROGRESSION.bands)).toBe(true)
    expect(canLower(100, [...DEFAULT_PROGRESSION.bands, { from: 100, step: 5 }])).toBe(true)
  })

  it('does not offer it when the drop would reach 0 kg or less, as the target then holds', () => {
    expect(canLower(2, [{ from: 0, step: 2.5 }])).toBe(false)
    expect(canLower(2.5, [{ from: 0, step: 2.5 }])).toBe(false)
    expect(canLower(2, DEFAULT_PROGRESSION.bands)).toBe(true)
  })
})
