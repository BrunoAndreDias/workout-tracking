import { describe, expect, it } from 'vitest'
import { done, ids, pending, SUPINO } from '../../../domain/workoutFixtures.ts'
import { restAfter } from '../restTimer.ts'
import { CANCEL, contextFor, DAY, KEEP, NOW, onDay, RAISE, S1, seconds, started, threeSets, tick } from './restFixtures.ts'

describe('ticking a set starts a rest', () => {
  it('ticking a Principal set starts a 3:00 rest for that set, from now', () => {
    const s = onDay([threeSets(SUPINO)])
    expect(restAfter(tick(SUPINO, 0), contextFor(s))).toEqual(started({ sessionId: S1, exerciseId: SUPINO, setIndex: 0, startedAt: NOW, endsAt: NOW + 180_000, total: 180_000 }))
  })

  it('ticking another set while a rest runs starts a new rest for that set', () => {
    const s = onDay([{ ...threeSets(SUPINO), sets: [done(8, 60), pending(8, 60), pending(8, 60)] }])
    const first = restAfter(tick(SUPINO, 0), contextFor(onDay([threeSets(SUPINO)])))
    if (first.kind !== 'start') throw new Error('no rest started')
    const later = NOW + 30_000
    expect(restAfter(tick(SUPINO, 1), contextFor(s, { running: first.rest, now: later }))).toMatchObject({ kind: 'start', rest: { setIndex: 1, startedAt: later, endsAt: later + 180_000 } })
  })
})

describe('un-ticking a set', () => {
  const s = onDay([{ ...threeSets(SUPINO), sets: [done(8, 60), done(8, 60), pending(8, 60)] }])
  const running = { sessionId: S1, exerciseId: SUPINO, setIndex: 1, startedAt: NOW, endsAt: NOW + 180_000, total: 180_000 }

  it('cancels the rest that set started', () => {
    expect(restAfter(tick(SUPINO, 1, false), contextFor(s, { running }))).toEqual(CANCEL)
  })

  it('cancels it with automatic rest off too', () => {
    expect(restAfter(tick(SUPINO, 1, false), contextFor(s, { running, automatic: false }))).toEqual(CANCEL)
  })

  it('leaves a rest another set started running', () => {
    expect(restAfter(tick(SUPINO, 0, false), contextFor(s, { running }))).toEqual(KEEP)
    expect(restAfter(tick(SUPINO, 0, false), contextFor(s))).toEqual(KEEP)
  })
})

describe('no rest starts', () => {
  it('after the session’s last pending set', () => {
    const s = onDay([{ ...threeSets(SUPINO), sets: [done(8, 60), done(8, 60), pending(8, 60)] }])
    expect(restAfter(tick(SUPINO, 2), contextFor(s))).toEqual(KEEP)
  })

  it('after the last pending set even with Cardio still to do, since Cardio is not a set', () => {
    const s = { ...onDay([{ ...threeSets(SUPINO), sets: [done(8, 60), done(8, 60), pending(8, 60)] }]), cardio: { done: false as const, minutes: 20, at: 1 } }
    expect(restAfter(tick(SUPINO, 2), contextFor(s))).toEqual(KEEP)
  })

  it('when the pending set left is in another Exercise, a rest does start', () => {
    const s = onDay([{ ...threeSets(SUPINO), sets: [done(8, 60), done(8, 60), pending(8, 60)] }, threeSets(RAISE)])
    expect(seconds(restAfter(tick(SUPINO, 2), contextFor(s)))).toBe(180)
  })

  it('when Cardio is ticked', () => {
    const s = { ...onDay([threeSets(SUPINO)]), cardio: { done: false as const, minutes: 20, at: 1 } }
    expect(restAfter({ type: 'setSessionCardioDone', sessionId: S1, done: true }, contextFor(s))).toEqual(KEEP)
  })

  it('on a session of an earlier date', () => {
    const s = onDay([threeSets(SUPINO)], DAY.id, '2026-10-05')
    expect(restAfter(tick(SUPINO, 0), contextFor(s))).toEqual(KEEP)
  })

  it('when automatic rest is off', () => {
    expect(restAfter(tick(SUPINO, 0), contextFor(onDay([threeSets(SUPINO)]), { automatic: false }))).toEqual(KEEP)
  })

  it('when the app is read-only', () => {
    expect(restAfter(tick(SUPINO, 0), contextFor(onDay([threeSets(SUPINO)]), { readOnly: true }))).toEqual(KEEP)
  })

  it('when the tick does not land: a set with no reps, a set already done, or a set that is not there', () => {
    const s = onDay([{ ...threeSets(SUPINO), sets: [pending(null, 60), done(8, 60), pending(8, 60)] }])
    for (const index of [0, 1, 5]) expect(restAfter(tick(SUPINO, index), contextFor(s))).toEqual(KEEP)
  })

  it('for a session that is not there', () => {
    const s = onDay([threeSets(SUPINO)])
    expect(restAfter({ ...tick(SUPINO, 0), sessionId: ids.session('gone') }, contextFor(s))).toEqual(KEEP)
  })

  it('for any other kind of change', () => {
    const s = onDay([threeSets(SUPINO)])
    expect(restAfter({ type: 'addSet', sessionId: S1, exerciseId: SUPINO }, contextFor(s))).toEqual(KEEP)
  })
})
