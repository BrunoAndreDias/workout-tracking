import { describe, expect, it } from 'vitest'
import { done, ids, pending, REMO, session, SQUAT, SUPINO } from '../../../domain/workoutFixtures.ts'
import { DEFAULT_PROGRESSION } from '../../../domain/progression.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { LoggedSet, SessionExercise, WorkoutSession } from '../../../domain/workouts.ts'
import { describeSession } from '../sessionCard.ts'
import { blockOf, dockAction, endedExercises, pickAfterTick, queueAround } from '../sessionFocus.ts'
import type { FocusPick } from '../sessionFocus.ts'
import { roundTickIn } from '../sessionSuperset.ts'
import { log, refusal, S1 } from './sessionFixtures.ts'

const CURLS = ids.exercise('ex-curls')
const PUSHDOWN = ids.exercise('ex-pushdown')

const NAMES = new Map<ExerciseId, string>([
  [CURLS, 'Curls'],
  [PUSHDOWN, 'Press-Downs'],
  [SUPINO, 'Supino'],
  [REMO, 'Remo'],
  [SQUAT, 'Agachamento'],
])
const nameOf = (id: ExerciseId) => NAMES.get(id) ?? '?'

const sets = (donePart: number, total: number): LoggedSet[] => Array.from({ length: total }, (_, i) => (i < donePart ? done(10, 20) : pending(10, 20)))
const lift = (exerciseId: ExerciseId, donePart: number, total = 3): SessionExercise => ({ exerciseId, sets: sets(donePart, total) })
const on = (exercises: readonly SessionExercise[]): WorkoutSession => session('s1', '2026-10-06', exercises)
const card = (s: WorkoutSession) => describeSession(s, [], () => false, DEFAULT_PROGRESSION.rir, nameOf)
const pick = (exerciseId: ExerciseId): FocusPick => ({ kind: 'exercise', exerciseId })
const join = (exerciseId: ExerciseId, joining: readonly ExerciseId[]) => ({ type: 'joinSuperset', sessionId: S1, exerciseId, joining }) as const
const tick = (s: WorkoutSession, exerciseId: ExerciseId): WorkoutSession => {
  const held = s.exercises.find((e) => e.exerciseId === exerciseId)
  const index = held?.sets.findIndex((set) => !set.done) ?? -1
  return log(s, [{ type: 'setSetDone', sessionId: S1, exerciseId, index, done: true }])
}

const blockFor = (s: WorkoutSession, exerciseId: ExerciseId) => {
  const block = blockOf(card(s), pick(exerciseId))
  if (!block) throw new Error('no block')
  return block
}
const round = (s: WorkoutSession, exerciseId: ExerciseId) => {
  const { round: number, rounds, toGo } = blockFor(s, exerciseId)
  return { number, rounds, toGo }
}

describe('joining Exercises into a superset', () => {
  const fresh = on([lift(CURLS, 1), lift(SUPINO, 0), lift(REMO, 0), lift(SQUAT, 0)])

  it('makes one block of the current Exercise and the picked ones, in session order, on round 1 of the longest', () => {
    const joined = log(fresh, [join(CURLS, [SQUAT, SUPINO])])
    expect(blockFor(joined, CURLS).members.map((m) => m.exercise.name)).toEqual(['Curls', 'Supino', 'Agachamento'])
    expect(round(joined, CURLS)).toEqual({ number: 1, rounds: 3, toGo: [CURLS, SUPINO, SQUAT] })
  })

  it('leaves the plan of the session and the sets as they were, and Anular puts the whole session back', () => {
    const joined = log(fresh, [join(CURLS, [SUPINO, REMO])])
    expect(joined.exercises).toBe(fresh.exercises)
    expect(log(joined, [{ type: 'setSupersets', sessionId: S1, supersets: fresh.supersets ?? [] }])).toEqual(fresh)
  })

  it('keeps the Exercise already ticked in the round out of it, and asks the new ones in it', () => {
    const running = log(on([lift(CURLS, 0), lift(PUSHDOWN, 0), lift(SUPINO, 0)]), [join(CURLS, [PUSHDOWN])])
    const midRound = tick(tick(tick(running, CURLS), PUSHDOWN), CURLS)
    expect(round(midRound, CURLS)).toEqual({ number: 2, rounds: 3, toGo: [PUSHDOWN] })
    const widened = log(midRound, [join(CURLS, [SUPINO])])
    expect(blockFor(widened, CURLS).members.map((m) => [m.exercise.name, m.state])).toEqual([
      ['Curls', 'ticked'],
      ['Supino', 'toGo'],
      ['Press-Downs', 'toGo'],
    ])
    expect(round(widened, CURLS)).toEqual({ number: 2, rounds: 4, toGo: [SUPINO, PUSHDOWN] })
  })

  it('gives an Exercise joined at 2 of 3 done its last set in round 1 only, and the fresh ones three rounds', () => {
    const joined = log(on([lift(CURLS, 2), lift(SUPINO, 0), lift(REMO, 0)]), [join(CURLS, [SUPINO, REMO])])
    expect(round(joined, CURLS)).toEqual({ number: 1, rounds: 3, toGo: [CURLS, SUPINO, REMO] })
    const afterOne = tick(tick(tick(joined, CURLS), SUPINO), REMO)
    expect(round(afterOne, SUPINO)).toEqual({ number: 2, rounds: 3, toGo: [SUPINO, REMO] })
    const states = blockFor(afterOne, SUPINO).members.map((m) => [m.exercise.name, m.state])
    expect(states).toEqual([
      ['Curls', 'out'],
      ['Supino', 'toGo'],
      ['Remo', 'toGo'],
    ])
  })

  it('takes an Exercise out of another superset, which stops being one with a single Exercise left', () => {
    const two = log(on([lift(CURLS, 0), lift(PUSHDOWN, 0), lift(SUPINO, 0)]), [join(CURLS, [PUSHDOWN])])
    const moved = log(two, [join(SUPINO, [PUSHDOWN])])
    expect(moved.supersets).toEqual([[{ exerciseId: SUPINO, offset: 0 }, { exerciseId: PUSHDOWN, offset: 0 }]])
  })

  it('refuses an Exercise that is not in the session, and ignores one already in the block', () => {
    expect(refusal(fresh, join(CURLS, [PUSHDOWN]))).toBe('the Exercise is in the session')
    const joined = log(fresh, [join(CURLS, [SUPINO])])
    expect(log(joined, [join(CURLS, [SUPINO])])).toBe(joined)
  })
})

describe('a round', () => {
  const pair = log(on([lift(CURLS, 0), lift(PUSHDOWN, 0), lift(SUPINO, 0)]), [join(CURLS, [PUSHDOWN])])

  it('starts no rest inside it and ends at the last tick of it, going on to the first Exercise again', () => {
    expect(roundTickIn(pair, CURLS)).toEqual({ kind: 'inside', next: PUSHDOWN })
    const half = tick(pair, CURLS)
    expect(roundTickIn(half, PUSHDOWN)).toEqual({ kind: 'ends', ticked: [CURLS, PUSHDOWN], next: CURLS })
  })

  it('goes on to the next Exercise after a tick, and to the first of the new round after the last one', () => {
    expect(pickAfterTick(card(pair), pick(CURLS))).toEqual(pick(PUSHDOWN))
    expect(pickAfterTick(card(tick(pair, CURLS)), pick(PUSHDOWN))).toEqual(pick(CURLS))
  })

  it('goes round to the Exercise before the one ticked when the order changed on the day', () => {
    const three = log(on([lift(CURLS, 0), lift(PUSHDOWN, 0), lift(REMO, 0)]), [join(CURLS, [PUSHDOWN, REMO])])
    expect(pickAfterTick(card(three), pick(REMO))).toEqual(pick(CURLS))
    expect(pickAfterTick(card(tick(three, REMO)), pick(PUSHDOWN))).toEqual(pick(CURLS))
  })

  it('says in the dock what follows without rest, and nothing at the round’s last Exercise', () => {
    expect(dockAction(card(pair), pick(CURLS))).toEqual({ kind: 'set', setNumber: 1, canTick: true, round: { then: 'Press-Downs' } })
    expect(dockAction(card(tick(pair, CURLS)), pick(PUSHDOWN))).toEqual({ kind: 'set', setNumber: 1, canTick: true, round: { then: null } })
  })

  it('counts a round when every Exercise with a pending set has been ticked once more', () => {
    const afterTwo = tick(tick(pair, CURLS), PUSHDOWN)
    expect(round(afterTwo, CURLS)).toEqual({ number: 2, rounds: 3, toGo: [CURLS, PUSHDOWN] })
  })

  it('drops an Exercise with no pending set out of the later rounds, and the others carry on', () => {
    const uneven = log(on([lift(CURLS, 0, 3), lift(PUSHDOWN, 0, 2)]), [join(CURLS, [PUSHDOWN])])
    const afterTwo = tick(tick(tick(tick(uneven, CURLS), PUSHDOWN), CURLS), PUSHDOWN)
    expect(round(afterTwo, CURLS)).toEqual({ number: 3, rounds: 3, toGo: [CURLS] })
    expect(roundTickIn(afterTwo, CURLS)).toEqual({ kind: 'ends', ticked: [CURLS], next: null })
    expect(blockFor(afterTwo, CURLS).members.map((m) => m.state)).toEqual(['toGo', 'out'])
  })

  it('numbers the places of the Exercises in the round, with a check on those ticked', () => {
    const three = log(on([lift(CURLS, 0), lift(PUSHDOWN, 0), lift(REMO, 0)]), [join(CURLS, [PUSHDOWN, REMO])])
    const members = blockFor(tick(three, CURLS), PUSHDOWN).members
    expect(members.map((m) => [m.state, m.place])).toEqual([['ticked', 1], ['toGo', 2], ['toGo', 3]])
  })

  it('shows a superset the current Exercise is not in as one group under A seguir, and its members nowhere else', () => {
    const grouped = log(on([lift(SUPINO, 0), lift(CURLS, 0), lift(PUSHDOWN, 0), lift(REMO, 0)]), [join(CURLS, [PUSHDOWN])])
    const queue = queueAround(card(grouped), pick(SUPINO))
    expect(queue.upNext.map((row) => (row.kind === 'superset' ? row.rows.map((l) => l.name) : row.kind === 'exercise' ? row.exercise.name : row.kind))).toEqual([['Curls', 'Press-Downs'], 'Remo'])
    const inside = queueAround(card(grouped), pick(CURLS))
    expect(inside.upNext.map((row) => (row.kind === 'exercise' ? row.exercise.name : row.kind))).toEqual(['Supino', 'Remo'])
  })

  it('asks about every Exercise once the last pending set of the superset is ticked, and about none before', () => {
    const near = log(on([lift(CURLS, 2), lift(PUSHDOWN, 3), lift(SUPINO, 0)]), [join(CURLS, [PUSHDOWN])])
    const finished = tick(near, CURLS)
    expect(endedExercises(card(near), card(finished), [])).toEqual([CURLS, PUSHDOWN])
    const mid = log(on([lift(CURLS, 0, 1), lift(PUSHDOWN, 0, 2)]), [join(CURLS, [PUSHDOWN])])
    expect(endedExercises(card(mid), card(tick(mid, CURLS)), [])).toEqual([])
  })
})

describe('leaving a superset', () => {
  const two = log(on([lift(CURLS, 1), lift(PUSHDOWN, 1), lift(SUPINO, 0)]), [join(CURLS, [PUSHDOWN])])

  it('leaves two single Exercises with their done sets when one of two leaves', () => {
    const left = log(two, [{ type: 'leaveSuperset', sessionId: S1, exerciseId: PUSHDOWN }])
    expect(left.supersets).toBeUndefined()
    expect(left.exercises).toEqual(two.exercises)
    expect(card(left).blocks).toEqual([])
  })

  it('leaves a superset of the others when one of three leaves', () => {
    const three = log(two, [join(CURLS, [SUPINO])])
    const left = log(three, [{ type: 'leaveSuperset', sessionId: S1, exerciseId: CURLS }])
    expect(left.supersets?.map((s) => s.map((m) => m.exerciseId))).toEqual([[SUPINO, PUSHDOWN]])
  })

  it('does nothing for an Exercise in no superset', () => {
    expect(log(two, [{ type: 'leaveSuperset', sessionId: S1, exerciseId: SUPINO }])).toBe(two)
  })

  it('also drops an Exercise removed from the session', () => {
    const removed = log(two, [{ type: 'removeSessionExercise', sessionId: S1, exerciseId: PUSHDOWN }])
    expect(removed.supersets).toBeUndefined()
  })
})
