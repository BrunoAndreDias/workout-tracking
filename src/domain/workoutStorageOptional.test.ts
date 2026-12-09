import { describe, expect, it } from 'vitest'
import { parseWorkoutSessions } from './workoutStorage.ts'
import { expectPresent } from './expectPresent.ts'

const NOTE = { text: 'Ombro ok', createdAt: '2026-10-06T19:30:00', updatedAt: '2026-10-06T19:41:00' }
const TARGET = { kg: 62.5, reps: 8, rir: 2 }
const session = (version: number, extra: object, exercise: object = {}) => ({
  version,
  sessions: [{ id: 's1', date: '2026-10-06', workoutDayId: null, exercises: [{ exerciseId: 'e1', sets: [], ...exercise }], ...extra }],
})

describe('a session’s stored notes and targets', () => {
  it('reads a note and a target, and leaves out the ones not stored', () => {
    const [read] = expectPresent(parseWorkoutSessions(session(4, { note: NOTE }, { note: NOTE, target: TARGET })))
    expect(read.note).toEqual(NOTE)
    expect(read.exercises[0]).toEqual({ exerciseId: 'e1', sets: [], note: NOTE, target: TARGET })
    const [bare] = expectPresent(parseWorkoutSessions(session(4, {})))
    expect(bare).not.toHaveProperty('note')
    expect(bare.exercises[0]).toEqual({ exerciseId: 'e1', sets: [] })
  })

  it('ignores a target stored before version 3', () => {
    expect(expectPresent(parseWorkoutSessions(session(2, {}, { target: 'x' })))[0].exercises[0]).not.toHaveProperty('target')
  })

  it.each([
    ['a null session note', session(4, { note: null })],
    ['a blank session note', session(4, { note: { ...NOTE, text: ' ' } })],
    ['a null exercise note', session(4, {}, { note: null })],
    ['an exercise note with a bad time', session(4, {}, { note: { ...NOTE, createdAt: '2026-10-06' } })],
    ['a null target', session(4, {}, { target: null })],
    ['a target with no reps', session(4, {}, { target: { kg: 60, rir: 2 } })],
    ['a version 1 session with no notes key', session(1, {})],
  ])('rejects the document for %s', (_, raw) => {
    expect(parseWorkoutSessions(raw)).toBe(null)
  })
})
