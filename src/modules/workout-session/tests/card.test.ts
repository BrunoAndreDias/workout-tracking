import { describe, expect, it } from 'vitest'
import { date, done, note, PEITO, pending, REMO, session, SQUAT, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { SessionCardio, SessionExercise, WorkoutSession } from '../../../domain/workouts.ts'
import { describeSession } from '../sessionCard.ts'
import type { CardRow, ExerciseRow } from '../sessionCard.ts'
import { log, S1 } from './sessionFixtures.ts'

const NAMES = new Map<ExerciseId, string>([
  [SUPINO, 'Flat Barbell Bench Press'],
  [REMO, 'Bent Over Barbell Rows'],
  [SQUAT, 'Agachamento livre'],
])
const nameOf = (id: ExerciseId) => NAMES.get(id) ?? '?'

const withCardio = (s: WorkoutSession, cardio: SessionCardio): WorkoutSession => ({ ...s, cardio })
const on = (exercises: readonly SessionExercise[]) => session('s1', '2026-10-06', exercises, 'd-peito')
const card = (s: WorkoutSession) => describeSession(s, PEITO, nameOf)

function lift(rows: readonly CardRow[], exerciseId: ExerciseId): ExerciseRow {
  const row = rows.find((r) => r.kind === 'exercise' && r.exercise.exerciseId === exerciseId)
  if (row?.kind !== 'exercise') throw new Error(`no row for ${exerciseId}`)
  return row.exercise
}

const target = { kg: 60, reps: 8, rir: 1, rirMax: 2 }
const reason = 'Última: 60 kg × 7 · alvo 1–2. Faz 8 com 60 kg.'
const mid = on([
  { exerciseId: SUPINO, sets: [done(8, 60, 2), done(8, 60, 1)] },
  { exerciseId: REMO, sets: [done(10, 40), pending(10, 40), pending(null, 40)], target, reason, note: note('Ombro') },
  { exerciseId: SQUAT, sets: [pending(null, null)] },
])

describe('the rows of the session card', () => {
  it('lists the Exercises in place order with the Cardio at its place', () => {
    const rows = card(withCardio(mid, { done: false, minutes: null, at: 1 })).rows
    expect(rows.map((r) => (r.kind === 'cardio' ? 'cardio' : r.exercise.name))).toEqual(['Flat Barbell Bench Press', 'cardio', 'Bent Over Barbell Rows', 'Agachamento livre'])
  })

  it('counts the done sets and folds an Exercise away once every set is done', () => {
    const { rows } = card(mid)
    expect([SUPINO, REMO, SQUAT].map((id) => [lift(rows, id).done, lift(rows, id).complete])).toEqual([[2, true], [1, false], [0, false]])
  })

  it('counts the After-effects noted for each Exercise, not those for the session', () => {
    const after = [SUPINO, SUPINO, null].map((exerciseId) => ({ date: date('2026-10-07'), exerciseId, note: note('Dor') }))
    const { rows } = card({ ...mid, after })
    expect([SUPINO, REMO].map((id) => lift(rows, id).afterEffects)).toEqual([2, 0])
  })

  it('an Exercise with no sets is not complete', () => {
    expect(lift(card(on([{ exerciseId: SUPINO, sets: [] }])).rows, SUPINO).complete).toBe(false)
  })

  it('the current Exercise is the first with a pending set', () => {
    const { rows } = card(mid)
    expect([SUPINO, REMO, SQUAT].map((id) => lift(rows, id).current)).toEqual([false, true, false])
    const finished = log(mid, [{ type: 'removeSessionExercise', sessionId: S1, exerciseId: REMO }, { type: 'removeSessionExercise', sessionId: S1, exerciseId: SQUAT }])
    expect(lift(card(finished).rows, SUPINO).current).toBe(false)
  })

  it('the RIR chips apply to the current Exercise first pending set only', () => {
    const { rows } = card(mid)
    expect(lift(rows, REMO).chips?.index).toBe(1)
    expect(lift(rows, SUPINO).chips).toBeNull()
    expect(lift(rows, SQUAT).chips).toBeNull()
  })

  it('the chips run 0 to 5, mark the chosen RIR, and mark those inside the RIR Target', () => {
    const chosen = log(mid, [{ type: 'tapSetRir', sessionId: S1, exerciseId: REMO, index: 1, rir: 3 }])
    expect(lift(card(chosen).rows, REMO).chips?.chips).toEqual([
      { rir: 0, chosen: false, inTarget: false },
      { rir: 1, chosen: false, inTarget: true },
      { rir: 2, chosen: false, inTarget: true },
      { rir: 3, chosen: true, inTarget: false },
      { rir: 4, chosen: false, inTarget: false },
      { rir: 5, chosen: false, inTarget: false },
    ])
  })

  it('no chip sits inside the target of an Exercise with none', () => {
    const blank = on([{ exerciseId: SQUAT, sets: [pending(5, 100)] }])
    expect(lift(card(blank).rows, SQUAT).chips?.chips.some((c) => c.inTarget)).toBe(false)
  })

  it('carries the Planned Exercise, the saved reason and the Exercise Note', () => {
    const { rows } = card(mid)
    expect(lift(rows, REMO)).toMatchObject({ planned: PEITO.exercises[1], reason, note: note('Ombro') })
    expect(lift(rows, SQUAT)).toMatchObject({ planned: null, reason: null })
  })

  it('shows the sets and rep range the session saved at its start, not the plan as edited since', () => {
    const kept = { role: 'isolation', sets: 3, reps: { min: 12, max: 15 } } as const
    const started = on([{ exerciseId: REMO, sets: [pending(12, 20)], planned: kept }, { exerciseId: SQUAT, sets: [pending(null, null)] }])
    const edited = { ...PEITO, exercises: [{ ...PEITO.exercises[1], sets: 5, reps: { min: 6, max: 8 } }, { exerciseId: SQUAT, role: 'main', sets: 4, reps: { min: 3, max: 5 } }] } as const
    const { rows } = describeSession(started, edited, nameOf)
    expect(lift(rows, REMO).planned).toEqual(kept)
    expect(lift(rows, SQUAT).planned).toEqual(edited.exercises[1])
    expect(lift(describeSession(started, undefined, nameOf).rows, REMO).planned).toEqual(kept)
  })

  it('a session saved before it kept its plan shows the plan as it stands now', () => {
    const edited = { ...PEITO, exercises: [{ ...PEITO.exercises[1], sets: 5 }] }
    expect(lift(describeSession(mid, edited, nameOf).rows, REMO).planned).toEqual(edited.exercises[0])
  })

  it('a set can be ticked with reps, and a done set can always be unticked', () => {
    const { rows } = card(mid)
    expect(lift(rows, REMO).sets.map((s) => s.canTick)).toEqual([true, true, false])
  })

  it('the Cardio can be ticked with minutes, and once done can be unticked', () => {
    const tickable = (cardio: SessionCardio) => card(withCardio(mid, cardio)).rows.find((r) => r.kind === 'cardio')
    expect(tickable({ done: false, minutes: null, at: 0 })).toMatchObject({ cardio: { canTick: false } })
    expect(tickable({ done: false, minutes: 0, at: 0 })).toMatchObject({ cardio: { canTick: true } })
    expect(tickable({ done: true, minutes: 20, at: 0 })).toMatchObject({ cardio: { canTick: true, done: true, minutes: 20 } })
  })
})

describe('ticking reads the same rule as the card', () => {
  it('a set the card greys out refuses the tick', () => {
    const ticked = log(mid, [{ type: 'setSetDone', sessionId: S1, exerciseId: REMO, index: 2, done: true }])
    expect(ticked).toEqual(mid)
    expect(lift(card(ticked).rows, REMO).sets[2].canTick).toBe(false)
  })

  it('a Cardio the card greys out refuses the tick', () => {
    const empty = withCardio(mid, { done: false, minutes: null, at: 3 })
    expect(log(empty, [{ type: 'setSessionCardioDone', sessionId: S1, done: true }])).toEqual(empty)
  })
})

describe('the tally of the session card', () => {
  it('counts the sets done out of all, and the muscle groups the done sets trained', () => {
    expect(card(mid).tally).toEqual({ done: 3, total: 6, cardioMinutes: 0, muscles: [
        { muscle: 'chest', sets: 2 },
        { muscle: 'back', sets: 1 },
        { muscle: 'delt-front', sets: 1 },
        { muscle: 'delt-rear', sets: 0.5 },
        { muscle: 'biceps', sets: 0.5 },
        { muscle: 'triceps', sets: 1 },
        { muscle: 'forearms', sets: 0.5 },
      ],
    })
  })

  it('counts the Cardio minutes only when it is done at 1 minute or more', () => {
    const minutes = (cardio: SessionCardio) => card(withCardio(mid, cardio)).tally.cardioMinutes
    expect([minutes({ done: true, minutes: 20, at: 0 }), minutes({ done: false, minutes: 20, at: 0 }), minutes({ done: true, minutes: 0, at: 0 })]).toEqual([20, 0, 0])
  })

  it('a session with only a Cardio has one row and no sets', () => {
    const cardioOnly = withCardio(on([]), { done: true, minutes: 30, at: 0 })
    expect(card(cardioOnly)).toEqual({
      rows: [{ kind: 'cardio', cardio: { done: true, minutes: 30, canTick: true } }],
      tally: { done: 0, total: 0, cardioMinutes: 30, muscles: [] },
    })
  })

  it('a session started blank has no rows and an empty tally', () => {
    const blank = session('s2', '2026-10-06', [])
    expect(describeSession(blank, undefined, nameOf)).toEqual({ rows: [], tally: { done: 0, total: 0, cardioMinutes: 0, muscles: [] } })
  })

  it('a session with no Workout Day plans no Exercise', () => {
    const free = { ...mid, workoutDayId: null }
    expect(describeSession(free, undefined, nameOf).rows.flatMap((r) => (r.kind === 'exercise' ? [r.exercise.planned] : []))).toEqual([null, null, null])
  })
})
