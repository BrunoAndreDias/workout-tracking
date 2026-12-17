import { describe, expect, it } from 'vitest'
import { done, session, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'
import { sessionsRead } from '../testing.ts'
import { FULL, refusalOf, SESSION } from './documentFixtures.ts'

const at = (version: number, ...sessions: unknown[]) => ({ version, sessions })
const bare = (exercise: object = {}) => ({ id: 's1', date: '2026-10-06', workoutDayId: null, exercises: [{ exerciseId: 'e1', sets: [], ...exercise }] })

describe('an older sessions document', () => {
  it('reads a version 1 plain-text note as written at midday of the session, and an empty one as no note', () => {
    const { note: _, ...noNote } = SESSION
    const v1 = { ...noNote, exercises: [{ exerciseId: 'e1', sets: [] }] }
    expect(sessionsRead(at(1, { ...v1, notes: 'Ombro ok' }, { ...v1, id: 's2', notes: '' }))).toEqual([
      { ...v1, note: { text: 'Ombro ok', createdAt: '2026-10-06T12:00:00', updatedAt: '2026-10-06T12:00:00' } },
      { ...v1, id: 's2' },
    ])
  })

  it('reads a version 2 set with reps as done and an empty one as pending, with no RIR and no target', () => {
    const v2 = { ...SESSION, exercises: [{ exerciseId: 'e1', sets: [{ reps: 8, kg: 62.5 }, { reps: null, kg: 60 }], target: { kg: 1, reps: 1, rir: 1 } }] }
    expect(sessionsRead(at(2, v2))[0].exercises).toEqual([
      {
        exerciseId: 'e1',
        sets: [
          { done: true, kg: 62.5, reps: 8, rir: null },
          { done: false, kg: 60, reps: null, rir: null },
        ],
      },
    ])
  })

  it('ignores a target stored before version 3', () => {
    expect(sessionsRead(at(2, bare({ target: 'x' })))[0].exercises[0]).not.toHaveProperty('target')
  })

  it('reads versions 3 and 4 with all their keys but the reason, and ignores a reason key there', () => {
    const { reason: _, ...noReason } = FULL.exercises[0]
    const old = { ...FULL, exercises: [noReason] }
    expect(sessionsRead(at(3, FULL))).toEqual([old])
    expect(sessionsRead(at(4, old))).toEqual([old])
    expect(sessionsRead(at(4, { ...FULL, exercises: [{ ...noReason, reason: 7 }] }))).toEqual([old])
  })

  it('reads a version 5 session unchanged, with no Cardio, and ignores a cardio key there', () => {
    const plain = session('s1', '2026-10-06', [{ exerciseId: SUPINO, sets: [done(8, 60)] }])
    const withCardio: WorkoutSession = { ...plain, cardio: { done: true, minutes: 25, at: 1 } }
    expect(sessionsRead(at(5, plain))).toEqual([plain])
    expect(sessionsRead(at(5, withCardio))[0]).not.toHaveProperty('cardio')
  })

  it('reads a version 6 session with no kept day name or plan, and ignores those keys there', () => {
    const plain = session('s1', '2026-10-06', [{ exerciseId: SUPINO, sets: [done(8, 60)] }], 'd1')
    const kept = { ...plain, dayName: 'Push', exercises: [{ ...plain.exercises[0], planned: { role: 'main', sets: 3, reps: { min: 6, max: 8 } } }] }
    expect(sessionsRead(at(6, plain))).toEqual([plain])
    expect(sessionsRead(at(6, kept))).toEqual([plain])
  })

  it('reads a version 7 session with each set’s RIR as its own and no Exercise RIR, and ignores an rir key on the Exercise there', () => {
    const V7 = 7
    const plain = session('s1', '2026-10-06', [{ exerciseId: SUPINO, sets: [done(8, 60, 2), done(8, 60)] }], 'd1')
    const withRir = { ...plain, exercises: [{ ...plain.exercises[0], rir: 3 }] }
    expect(sessionsRead(at(V7, plain))).toEqual([plain])
    expect(sessionsRead(at(V7, withRir))).toEqual([plain])
  })

  it('reads a version 8 session with no pain score or lower-load mark, and ignores those keys there', () => {
    const V8 = 8
    const plain = session('s1', '2026-10-06', [{ exerciseId: SUPINO, sets: [done(8, 60)], rir: 2 }], 'd1')
    const withPain = { ...plain, exercises: [{ ...plain.exercises[0], pain: 7, lowerLoad: true }] }
    expect(sessionsRead(at(V8, plain))).toEqual([plain])
    expect(sessionsRead(at(V8, withPain))).toEqual([plain])
  })

  it.each([
    ['a version 1 session without notes', at(1, { ...SESSION, note: undefined })],
    ['a version 1 session with no notes key', at(1, bare())],
  ])('refuses the document for %s', (_, raw) => {
    expect(refusalOf(raw)).toBe('the stored document has the stored shape')
  })
})
