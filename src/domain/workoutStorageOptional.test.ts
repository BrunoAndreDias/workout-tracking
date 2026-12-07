import { describe, expect, it } from 'vitest'
import { parseWorkoutPlans, parseWorkoutSessions } from './workoutStorage.ts'
import { expectPresent } from './expectPresent.ts'
import { storedPlans } from './workoutFixtures.ts'

const ROW = { exerciseId: 'e1', role: 'main', sets: 4, reps: { min: 6, max: 6 } }
const day = (id: string, exercises: object[] = []) => ({ id, name: id, exercises })
const PLAN = { id: 'p1', name: 'Força', split: 'ppf', blocks: [{ id: 'b1', name: 'Bloco A', weeks: 2, light: false, days: [day('d1', [ROW]), day('d2'), day('d3')], runs: [{ exerciseId: 'e1', weeks: 10, since: '2026-09-28' }] }] }
const withStart = (start: unknown) => storedPlans([start === undefined ? PLAN : { ...PLAN, start }], 'p1')
const readStart = (raw: unknown) => parseWorkoutPlans(raw)?.plans[0].start

describe('a plan’s stored start', () => {
  it('reads a start on one of its blocks', () => {
    expect(readStart(withStart({ blockId: 'b1', since: '2026-10-05' }))).toEqual({ blockId: 'b1', since: '2026-10-05' })
  })

  it('drops keys a start does not have', () => {
    expect(readStart(withStart({ blockId: 'b1', since: '2026-10-05', week: 2 }))).toEqual({ blockId: 'b1', since: '2026-10-05' })
  })

  it('reads null as not started', () => {
    expect(readStart(withStart(null))).toBe(null)
  })

  it.each([
    ['no start key', undefined],
    ['a block not in the plan', { blockId: 'b9', since: '2026-10-05' }],
    ['no blockId', { since: '2026-10-05' }],
    ['no since', { blockId: 'b1' }],
    ['a null since', { blockId: 'b1', since: null }],
    ['a bad date', { blockId: 'b1', since: '2026-02-30' }],
    ['a number since', { blockId: 'b1', since: 20261005 }],
    ['a string', '2026-10-05'],
    ['a list', [{ blockId: 'b1', since: '2026-10-05' }]],
    ['false', false],
  ])('rejects the document for %s', (_, start) => {
    expect(parseWorkoutPlans(withStart(start))).toBe(null)
  })
})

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
