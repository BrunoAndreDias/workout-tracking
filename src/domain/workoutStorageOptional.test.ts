import { describe, expect, it } from 'vitest'
import { parseWorkoutPlans, parseWorkoutSessions } from './workoutStorage.ts'
import { expectPresent } from './expectPresent.ts'

const ROW = { exerciseId: 'e1', role: 'main', sets: 4, reps: { min: 6, max: 6 }, weeks: 10 }
const day = (id: string, exercises: object[] = []) => ({ id, name: id, exercises })
const block = (row: object) => ({ id: 'b1', name: 'Bloco A', weeks: 2, light: false, days: [day('d1', [row]), day('d2'), day('d3')] })
const PLAN = { id: 'p1', name: 'Força', split: 'ppf', blocks: [block({ ...ROW, since: null })] }
const plans = (version: number, plan: object) => ({ version, plans: [plan], activePlanId: 'p1' })

const withSince = (since: unknown) => plans(4, { ...PLAN, start: null, blocks: [block({ ...ROW, since })] })
const { since: _, ...withoutSince } = { ...ROW, since: null }
const readSince = (raw: unknown) => parseWorkoutPlans(raw)?.plans[0].blocks[0].days[0].exercises[0].since

describe('a Planned Exercise’s stored since', () => {
  it.each([
    ['a date', '2026-09-28', '2026-09-28'],
    ['null', null, null],
  ])('reads %s', (_, since, expected) => {
    expect(readSince(withSince(since))).toBe(expected)
  })

  it('reads no since key as not started', () => {
    expect(readSince(plans(4, { ...PLAN, start: null, blocks: [block(withoutSince)] }))).toBe(null)
  })

  it.each([
    ['a bad date', '2026-02-30'],
    ['an empty string', ''],
    ['a date and time', '2026-09-28T10:00:00'],
    ['a number', 20260928],
    ['false', false],
    ['an object', { date: '2026-09-28' }],
  ])('rejects the document for %s', (_, since) => {
    expect(parseWorkoutPlans(withSince(since))).toBe(null)
  })
})

const withStart = (version: 2 | 3 | 4, start: unknown) => {
  const { split, blocks, ...rest } = PLAN
  const base = version === 2 ? { ...rest, blocks: blocks.map(({ light: __, ...b }) => b) } : { ...rest, split, blocks }
  return plans(version, start === undefined ? base : { ...base, start })
}
const readStart = (raw: unknown) => parseWorkoutPlans(raw)?.plans[0].start

describe.each([2, 3, 4] as const)('a version %i plan’s stored start', (version) => {
  it('reads a start on one of its blocks', () => {
    expect(readStart(withStart(version, { blockId: 'b1', since: '2026-10-05' }))).toEqual({ blockId: 'b1', since: '2026-10-05' })
  })

  it('drops keys a start does not have', () => {
    expect(readStart(withStart(version, { blockId: 'b1', since: '2026-10-05', week: 2 }))).toEqual({ blockId: 'b1', since: '2026-10-05' })
  })

  it('reads null as not started', () => {
    expect(readStart(withStart(version, null))).toBe(null)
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
    expect(parseWorkoutPlans(withStart(version, start))).toBe(null)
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
