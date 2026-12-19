import { describe, expect, it } from 'vitest'
import { done, pending, REMO, session, SQUAT, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { DEFAULT_PROGRESSION } from '../../../domain/progression.ts'
import type { SessionCardio, SessionExercise, WorkoutSession } from '../../../domain/workouts.ts'
import { describeSession } from '../sessionCard.ts'
import type { CardRow } from '../sessionCard.ts'
import { currentPick, dockAction, endedExercises, pickAfterTick, queueAround, startingPick, wentUp } from '../sessionFocus.ts'
import type { FocusPick, UpNext } from '../sessionFocus.ts'

const NAMES = new Map<ExerciseId, string>([
  [SUPINO, 'Supino'],
  [REMO, 'Remo'],
  [SQUAT, 'Agachamento'],
])
const nameOf = (id: ExerciseId) => NAMES.get(id) ?? '?'

const on = (date: string, exercises: readonly SessionExercise[], id = `s-${date}`): WorkoutSession => session(id, date, exercises)

const cardOf = (s: WorkoutSession, cardio?: SessionCardio) => describeSession(cardio ? { ...s, cardio } : s, [], () => false, DEFAULT_PROGRESSION.rir, nameOf)
const rowsOf = (s: WorkoutSession, cardio?: SessionCardio): readonly CardRow[] => cardOf(s, cardio).rows
const exercise = (id: ExerciseId): FocusPick => ({ kind: 'exercise', exerciseId: id })
const CARDIO: FocusPick = { kind: 'cardio' }
const nameAt = (row: UpNext | CardRow | undefined) => (row?.kind === 'exercise' ? row.exercise.name : row?.kind === 'superset' ? 'superset' : row?.kind)

describe('the current Exercise of the focus view', () => {
  const mid = on('2026-10-06', [
    { exerciseId: SUPINO, sets: [done(8, 60), pending(8, 60), pending(8, 60)] },
    { exerciseId: REMO, sets: [pending(10, 40), pending(10, 40)] },
    { exerciseId: SQUAT, sets: [done(5, 80)] },
  ])

  it('starts at the first Exercise with a pending set, in the session order', () => {
    expect(startingPick(rowsOf(mid))).toEqual(exercise(SUPINO))
  })

  it('starts at the Cardio when it is all that is pending, and at nothing when all is done', () => {
    const onlyCardio = on('2026-10-06', [])
    expect(startingPick(rowsOf(onlyCardio, { done: false, minutes: 20, at: 0 }))).toEqual(CARDIO)
    expect(startingPick(rowsOf(on('2026-10-06', [{ exerciseId: SQUAT, sets: [done(5, 80)] }])))).toBeNull()
  })

  it('keeps what was chosen, also an Exercise with no pending set, while the session still holds it', () => {
    expect(currentPick(rowsOf(mid), exercise(SQUAT))).toEqual(exercise(SQUAT))
    expect(currentPick(rowsOf(mid), exercise(REMO))).toEqual(exercise(REMO))
  })

  it('falls back to the first pending Exercise when the chosen one is gone', () => {
    expect(currentPick(rowsOf(on('2026-10-06', [{ exerciseId: REMO, sets: [pending(10, 40)] }])), exercise(SUPINO))).toEqual(exercise(REMO))
  })

  it('stays on the Exercise ticked while it has another pending set, else goes to the first of A seguir', () => {
    expect(pickAfterTick(cardOf(mid), exercise(SUPINO))).toEqual(exercise(SUPINO))
    const lastOne = on('2026-10-06', [
      { exerciseId: SUPINO, sets: [done(8, 60), done(8, 60), pending(8, 60)] },
      { exerciseId: REMO, sets: [pending(10, 40)] },
    ])
    expect(pickAfterTick(cardOf(lastOne), exercise(SUPINO))).toEqual(exercise(REMO))
  })

  it('has nothing current after the last tick of the session, and goes on to a pending Cardio', () => {
    const last = on('2026-10-06', [{ exerciseId: SUPINO, sets: [pending(8, 60)] }])
    expect(pickAfterTick(cardOf(last), exercise(SUPINO))).toBeNull()
    expect(pickAfterTick(cardOf(last, { done: false, minutes: 20, at: 1 }), exercise(SUPINO))).toEqual(CARDIO)
  })

  it('lists the others in session order, those with a pending set under A seguir and the rest under Feitos', () => {
    const queue = queueAround(cardOf(mid, { done: true, minutes: 20, at: 1 }), exercise(SUPINO))
    expect(queue.upNext.map(nameAt)).toEqual(['Remo'])
    expect(queue.finished.map(nameAt)).toEqual(['cardio', 'Agachamento'])
  })

  it('shows the Cardio under A seguir while it is pending', () => {
    expect(queueAround(cardOf(mid, { done: false, minutes: null, at: 1 }), exercise(SUPINO)).upNext.map(nameAt)).toEqual(['cardio', 'Remo'])
  })
})

describe('the dock of the focus view', () => {
  const mid = on('2026-10-06', [
    { exerciseId: SUPINO, sets: [done(8, 60), pending(8, 62.5)] },
    { exerciseId: REMO, sets: [pending(null, 40)] },
    { exerciseId: SQUAT, sets: [done(5, 80)] },
  ])

  it('ticks the first pending set of the current Exercise', () => {
    expect(dockAction(cardOf(mid), exercise(SUPINO))).toEqual({ kind: 'set', setNumber: 2, canTick: true, round: null })
  })

  it('cannot tick a set with no reps, and says so through canTick', () => {
    expect(dockAction(cardOf(mid), exercise(REMO))).toEqual({ kind: 'set', setNumber: 1, canTick: false, round: null })
  })

  it('ticks the Cardio when it is current and pending', () => {
    expect(dockAction(cardOf(mid, { done: false, minutes: 30, at: 3 }), CARDIO)).toEqual({ kind: 'cardio', canTick: true })
    expect(dockAction(cardOf(mid, { done: false, minutes: null, at: 3 }), CARDIO)).toEqual({ kind: 'cardio', canTick: false })
  })

  it('continues to the next Exercise when the current one has no pending set but another does', () => {
    expect(dockAction(cardOf(mid), exercise(SQUAT))).toEqual({ kind: 'continue' })
  })

  it('finishes once nothing is pending, also with nothing current', () => {
    const finished = on('2026-10-06', [{ exerciseId: SQUAT, sets: [done(5, 80)] }])
    expect(dockAction(cardOf(finished), exercise(SQUAT))).toEqual({ kind: 'finish' })
    expect(dockAction(cardOf(finished), null)).toEqual({ kind: 'finish' })
    expect(dockAction(cardOf(on('2026-10-06', [])), null)).toEqual({ kind: 'finish' })
  })
})

describe('the Exercise whose end the focus view asks about', () => {
  const before = on('2026-10-06', [
    { exerciseId: SUPINO, sets: [done(8, 60), done(8, 60), pending(8, 60)] },
    { exerciseId: REMO, sets: [pending(10, 40), pending(10, 40)] },
  ])
  const afterLast = on('2026-10-06', [
    { exerciseId: SUPINO, sets: [done(8, 60), done(8, 60), done(8, 60)] },
    { exerciseId: REMO, sets: [pending(10, 40), pending(10, 40)] },
  ])
  const afterRemo = on('2026-10-06', [
    { exerciseId: SUPINO, sets: [done(8, 60), done(8, 60), done(8, 60)] },
    { exerciseId: REMO, sets: [done(10, 40), pending(10, 40)] },
  ])

  it('is the Exercise whose last pending set was just ticked', () => {
    expect(endedExercises(cardOf(before), cardOf(afterLast), [])).toEqual([SUPINO])
  })

  it('stays unasked while a set of the Exercise is still pending', () => {
    const mid = on('2026-10-06', [{ exerciseId: SUPINO, sets: [done(8, 60), done(8, 60), pending(8, 60)] }, { exerciseId: REMO, sets: [pending(10, 40)] }])
    const first = on('2026-10-06', [{ exerciseId: SUPINO, sets: [done(8, 60), pending(8, 60), pending(8, 60)] }, { exerciseId: REMO, sets: [pending(10, 40)] }])
    expect(endedExercises(cardOf(first), cardOf(mid), [])).toEqual([])
  })

  it('goes away at the next tick on another Exercise, and stays through a change that ticked nothing', () => {
    expect(endedExercises(cardOf(afterLast), cardOf(afterRemo), [SUPINO])).toEqual([])
    expect(endedExercises(cardOf(afterRemo), cardOf(afterRemo), [SUPINO])).toEqual([SUPINO])
  })

  it('goes away at a Cardio tick', () => {
    const cardio = (done: boolean) => cardOf(afterLast, { done, minutes: 20, at: 1 })
    expect(endedExercises(cardio(false), cardio(true), [SUPINO])).toEqual([])
  })

  it('comes back when the last set is un-ticked and ticked again', () => {
    expect(endedExercises(cardOf(afterLast), cardOf(before), [SUPINO])).toEqual([])
    expect(endedExercises(cardOf(before), cardOf(afterLast), [])).toEqual([SUPINO])
  })

  it('drops the card for good once the Exercise has a pending set, also after that set is removed', () => {
    const added = on('2026-10-06', [{ exerciseId: SUPINO, sets: [done(8, 60), done(8, 60), done(8, 60), pending(8, 60)] }, { exerciseId: REMO, sets: [pending(10, 40), pending(10, 40)] }])
    expect(endedExercises(cardOf(afterLast), cardOf(added), [SUPINO])).toEqual([])
    expect(endedExercises(cardOf(added), cardOf(afterLast), [])).toEqual([])
  })

  it('also asks about the last Exercise of the session', () => {
    const lone = on('2026-10-06', [{ exerciseId: SQUAT, sets: [pending(5, 80)] }])
    const loneDone = on('2026-10-06', [{ exerciseId: SQUAT, sets: [done(5, 80)] }])
    expect(endedExercises(cardOf(lone), cardOf(loneDone), [])).toEqual([SQUAT])
  })
})

describe('the Exercises that went up', () => {
  const earlier = on('2026-10-01', [{ exerciseId: SUPINO, sets: [done(8, 60), done(6, 60)] }])
  const now = (exercises: readonly SessionExercise[]) => on('2026-10-08', exercises)
  const up = (current: WorkoutSession, history: readonly WorkoutSession[] = [earlier]) => wentUp([...history, current], current, nameOf)

  it('counts more kg, with the difference in kg', () => {
    expect(up(now([{ exerciseId: SUPINO, sets: [done(5, 62.5)] }]))).toEqual([{ exerciseId: SUPINO, name: 'Supino', kg: 62.5, reps: 5, gain: { unit: 'kg', by: 2.5 } }])
  })

  it('counts more reps at the same kg, with the difference in reps', () => {
    expect(up(now([{ exerciseId: SUPINO, sets: [done(9, 60)] }]))).toMatchObject([{ kg: 60, reps: 9, gain: { unit: 'reps', by: 1 } }])
  })

  it('ignores less kg, and the same kg with the same or fewer reps', () => {
    expect(up(now([{ exerciseId: SUPINO, sets: [done(12, 57.5)] }]))).toEqual([])
    expect(up(now([{ exerciseId: SUPINO, sets: [done(8, 60)] }]))).toEqual([])
    expect(up(now([{ exerciseId: SUPINO, sets: [done(7, 60)] }]))).toEqual([])
  })

  it('compares the best done set, ignoring a pending one', () => {
    expect(up(now([{ exerciseId: SUPINO, sets: [done(8, 60), pending(8, 70)] }]))).toEqual([])
  })

  it('does not count an Exercise with no earlier session, or one with no done set now', () => {
    expect(up(now([{ exerciseId: REMO, sets: [done(10, 40)] }]))).toEqual([])
    expect(up(now([{ exerciseId: SUPINO, sets: [pending(8, 80)] }]))).toEqual([])
  })

  it('compares with the last earlier session that holds the Exercise, not an older one or a later one', () => {
    const lighter = on('2026-10-04', [{ exerciseId: SUPINO, sets: [done(8, 50)] }])
    const later = on('2026-10-12', [{ exerciseId: SUPINO, sets: [done(8, 90)] }])
    const current = now([{ exerciseId: SUPINO, sets: [done(8, 55)] }])
    expect(up(current, [earlier, lighter, later])).toMatchObject([{ gain: { unit: 'kg', by: 5 } }])
  })

  it('skips an earlier session where the Exercise has no done set', () => {
    const skipped = on('2026-10-05', [{ exerciseId: SUPINO, sets: [pending(8, 100)] }])
    expect(up(now([{ exerciseId: SUPINO, sets: [done(5, 62.5)] }]), [earlier, skipped])).toMatchObject([{ gain: { unit: 'kg', by: 2.5 } }])
  })

  it('compares a bodyweight Exercise by its reps', () => {
    const before = on('2026-10-01', [{ exerciseId: SQUAT, sets: [done(10, null), done(8, null)] }])
    expect(up(now([{ exerciseId: SQUAT, sets: [done(12, null)] }]), [before])).toEqual([{ exerciseId: SQUAT, name: 'Agachamento', kg: null, reps: 12, gain: { unit: 'reps', by: 2 } }])
    expect(up(now([{ exerciseId: SQUAT, sets: [done(10, null)] }]), [before])).toEqual([])
  })

  it('compares with an earlier session of the same date placed before it, and lists in session order', () => {
    const morning = on('2026-10-08', [{ exerciseId: REMO, sets: [done(10, 40)] }], 'morning')
    const evening = on('2026-10-08', [{ exerciseId: SUPINO, sets: [done(9, 60)] }, { exerciseId: REMO, sets: [done(10, 42.5)] }], 'evening')
    expect(wentUp([earlier, morning, evening], evening, nameOf).map((e) => e.name)).toEqual(['Supino', 'Remo'])
    expect(wentUp([earlier, morning, evening], morning, nameOf)).toEqual([])
  })
})
