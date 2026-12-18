import { describe, expect, it } from 'vitest'
import { block, cycle, date, done, ids, note, PEITO, pending, REMO, session, SQUAT, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { SessionCardio, SessionExercise, WorkoutDay, WorkoutSession } from '../../../domain/workouts.ts'
import { describeSession, foldOf, foldsAfter, NO_FOLDS } from '../sessionCard.ts'
import type { CardFolds, CardRow, ExerciseFold, ExerciseRow } from '../sessionCard.ts'
import { log, S1 } from './sessionFixtures.ts'

const NAMES = new Map<ExerciseId, string>([
  [SUPINO, 'Flat Barbell Bench Press'],
  [REMO, 'Bent Over Barbell Rows'],
  [SQUAT, 'Agachamento livre'],
])
const nameOf = (id: ExerciseId) => NAMES.get(id) ?? '?'

const withCardio = (s: WorkoutSession, cardio: SessionCardio): WorkoutSession => ({ ...s, cardio })
const on = (exercises: readonly SessionExercise[]) => session('s1', '2026-10-06', exercises, 'd-peito')
const plansWith = (day: WorkoutDay) => [cycle(null, [block('b', 8, [day, { id: ids.day('d2'), name: 'Dia 2', exercises: [] }, { id: ids.day('d3'), name: 'Dia 3', exercises: [] }])], 'b')]
const card = (s: WorkoutSession) => describeSession(s, plansWith(PEITO), false, nameOf)

function lift(rows: readonly CardRow[], exerciseId: ExerciseId): ExerciseRow {
  const row = rows.find((r) => r.kind === 'exercise' && r.exercise.exerciseId === exerciseId)
  if (row?.kind !== 'exercise') throw new Error(`no row for ${exerciseId}`)
  return row.exercise
}

const target = { kg: 60, reps: 8, rir: 1, rirMax: 2 }
const reason = 'Mais duro do que o alvo: mantém 40 kg × 10\nÚltima 40 kg × 10'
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

  it('shows each set’s resolved RIR and where it comes from: its own, the Exercise’s, or none', () => {
    expect(lift(card(mid).rows, REMO).sets.map((s) => [s.resolvedRir, s.rirFrom])).toEqual([[null, 'none'], [null, 'none'], [null, 'none']])
    const logged = log(mid, [
      { type: 'setExerciseRir', sessionId: S1, exerciseId: REMO, rir: 3 },
      { type: 'setSetRir', sessionId: S1, exerciseId: REMO, index: 2, rir: 0 },
    ])
    const remo = lift(card(logged).rows, REMO)
    expect(remo.rir).toBe(3)
    expect(remo.sets.map((s) => [s.resolvedRir, s.rirFrom])).toEqual([[3, 'exercise'], [3, 'exercise'], [0, 'own']])
    expect(remo.sets.map((s) => s.rir)).toEqual([null, null, 0])
  })

  it('names the RIR Target the session kept, or the Role’s normal one, and none for an Exercise outside the plan', () => {
    const { rows } = card(mid)
    expect([REMO, SUPINO, SQUAT].map((id) => lift(rows, id).rirTarget)).toEqual([{ min: 1, max: 2, light: false }, { min: 2, max: 2, light: false }, null])
  })

  it('in a light block, an Exercise that kept no target names its Role’s light target, and one that kept one keeps it', () => {
    const { rows } = describeSession(mid, plansWith(PEITO), true, nameOf)
    expect([REMO, SUPINO].map((id) => lift(rows, id).rirTarget)).toEqual([{ min: 1, max: 2, light: false }, { min: 4, max: 4, light: true }])
    expect(lift(rows, SUPINO).dial.filter((d) => d.inTarget).map((d) => d.rir)).toEqual([4])
  })

  it('the dial runs 0 to 5, marks those inside the RIR Target, and starts at the top of the target', () => {
    const remo = lift(card(mid).rows, REMO)
    expect(remo.dial).toEqual([
      { rir: 0, inTarget: false },
      { rir: 1, inTarget: true },
      { rir: 2, inTarget: true },
      { rir: 3, inTarget: false },
      { rir: 4, inTarget: false },
      { rir: 5, inTarget: false },
    ])
    expect(remo.dialStart).toBe(2)
    const light = on([{ exerciseId: REMO, sets: [pending(12, 20)], target: { kg: 20, reps: 12, rir: 2, rirMax: 5, light: true } }])
    expect(lift(card(light).rows, REMO).dialStart).toBe(5)
  })

  it('no dial value sits inside the target of an Exercise with none', () => {
    const squat = lift(card(mid).rows, SQUAT)
    expect(squat.dial.some((d) => d.inTarget)).toBe(false)
    expect(squat.dialStart).toBe(2)
  })

  it('shows the pain score, 0 included, and flags it above 5 so the card can tell the user to stop', () => {
    const scored = (pain: number | undefined) => lift(card(on([{ exerciseId: SUPINO, sets: [pending(8, 60)], ...(pain !== undefined && { pain }) }])).rows, SUPINO)
    expect([undefined, 0, 5, 6, 10].map((pain) => [scored(pain).pain, scored(pain).painful])).toEqual([
      [null, false],
      [0, false],
      [5, false],
      [6, true],
      [10, true],
    ])
  })

  it('carries the Planned Exercise and the Exercise Note', () => {
    const { rows } = card(mid)
    expect(lift(rows, REMO)).toMatchObject({ planned: PEITO.exercises[1], note: note('Ombro') })
    expect(lift(rows, SQUAT)).toMatchObject({ planned: null })
  })

  it('shows the saved change above one quiet line with the last session, the rep range and the RIR Target', () => {
    const { rows } = card(mid)
    expect(lift(rows, REMO).target).toEqual({ change: 'Mais duro do que o alvo: mantém 40 kg × 10', quiet: 'Última 40 kg × 10 · alvo 10–15 · RIR 1–2' })
  })

  it('shows only the quiet line when the saved reason has no change', () => {
    const plain = on([{ exerciseId: REMO, sets: [pending(10, 40)], target, reason: '\nÚltima 40 kg × 10/10' }])
    expect(lift(card(plain).rows, REMO).target).toEqual({ change: null, quiet: 'Última 40 kg × 10/10 · alvo 10–15 · RIR 1–2' })
  })

  it('shows the range and the RIR Target alone for a planned Exercise with no earlier session, and nothing for one added by hand', () => {
    const { rows } = card(on([{ exerciseId: SUPINO, sets: [pending(null, null)] }, { exerciseId: SQUAT, sets: [pending(null, null)] }]))
    expect(lift(rows, SUPINO).target).toEqual({ change: null, quiet: 'alvo 6–8 · RIR 2' })
    expect(lift(rows, SQUAT).target).toBeNull()
  })

  it('shows a reason saved before the quiet line as the change line, as saved', () => {
    const old = on([{ exerciseId: REMO, sets: [pending(10, 40)], target, reason: 'Última: 40 kg × 10 · alvo 1–2. Faz 10 com 40 kg.' }])
    expect(lift(card(old).rows, REMO).target?.change).toBe('Última: 40 kg × 10 · alvo 1–2. Faz 10 com 40 kg.')
  })

  it('shows the sets and rep range the session saved at its start, not the plan as edited since, and no plan for an Exercise added by hand', () => {
    const kept = { role: 'isolation', sets: 3, reps: { min: 12, max: 15 } } as const
    const started = { ...on([{ exerciseId: REMO, sets: [pending(12, 20)], planned: kept }, { exerciseId: SQUAT, sets: [pending(null, null)] }]), dayName: 'Peito' }
    const edited = { ...PEITO, exercises: [{ ...PEITO.exercises[1], sets: 5, reps: { min: 6, max: 8 } }, { exerciseId: SQUAT, role: 'main', sets: 4, reps: { min: 3, max: 5 } }] } as const
    const { rows } = describeSession(started, plansWith(edited), false, nameOf)
    expect(lift(rows, REMO).planned).toEqual(kept)
    expect(lift(rows, SQUAT)).toMatchObject({ planned: null, rirTarget: null })
    expect(lift(describeSession(started, [], false, nameOf).rows, REMO).planned).toEqual(kept)
  })

  it('a session saved before it kept its plan shows the plan as it stands now', () => {
    const edited = { ...PEITO, exercises: [{ ...PEITO.exercises[1], sets: 5 }] }
    expect(lift(describeSession(mid, plansWith(edited), false, nameOf).rows, REMO).planned).toEqual(edited.exercises[0])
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

describe('the fold of an Exercise on the card', () => {
  const two = on([
    { exerciseId: SUPINO, sets: [done(8, 60), pending(8, 60)] },
    { exerciseId: REMO, sets: [pending(10, 40), pending(10, 40)] },
  ])

  function sessionCard(start: WorkoutSession) {
    let current = start
    let folds: CardFolds = NO_FOLDS
    const row = (exerciseId: ExerciseId) => lift(card(current).rows, exerciseId)
    return {
      tick(exerciseId: ExerciseId, index: number) {
        const before = row(exerciseId)
        folds = foldsAfter(folds, { type: 'tick', lift: before, index })
        current = log(current, [{ type: 'setSetDone', sessionId: S1, exerciseId, index, done: !before.sets[index]?.done }])
      },
      reopen(exerciseId: ExerciseId) {
        folds = foldsAfter(folds, { type: 'reopen', exerciseId })
      },
      close(exerciseId: ExerciseId) {
        folds = foldsAfter(folds, { type: 'close', exerciseId })
      },
      fold: (exerciseId: ExerciseId): ExerciseFold => foldOf(folds, row(exerciseId)),
    }
  }

  it('is in progress while a set is not done, and folded when every set is done and nothing holds it open', () => {
    const view = sessionCard(on([{ exerciseId: SUPINO, sets: [done(8, 60)] }, { exerciseId: REMO, sets: [pending(10, 40)] }]))
    expect([view.fold(SUPINO), view.fold(REMO)]).toEqual(['folded', 'inProgress'])
  })

  it('ticking the last set leaves the Exercise just finished, until a set of another Exercise is ticked', () => {
    const view = sessionCard(two)
    view.tick(SUPINO, 1)
    expect(view.fold(SUPINO)).toBe('justFinished')
    view.tick(REMO, 0)
    expect(view.fold(SUPINO)).toBe('folded')
  })

  it('finishing another Exercise folds the one just finished', () => {
    const view = sessionCard(two)
    view.tick(SUPINO, 1)
    view.tick(REMO, 0)
    view.tick(REMO, 1)
    expect([view.fold(SUPINO), view.fold(REMO)]).toEqual(['folded', 'justFinished'])
  })

  it('Fechar folds the Exercise just finished', () => {
    const view = sessionCard(two)
    view.tick(SUPINO, 1)
    view.close(SUPINO)
    expect(view.fold(SUPINO)).toBe('folded')
  })

  it('a reopened Exercise stays open when another is ticked, until Fechar', () => {
    const view = sessionCard(two)
    view.tick(SUPINO, 1)
    view.close(SUPINO)
    view.reopen(SUPINO)
    view.tick(REMO, 0)
    expect(view.fold(SUPINO)).toBe('heldOpen')
    view.close(SUPINO)
    expect(view.fold(SUPINO)).toBe('folded')
  })

  it('a reopened Exercise finished again is just finished, and folds when another Exercise is ticked', () => {
    const view = sessionCard(two)
    view.tick(SUPINO, 1)
    view.close(SUPINO)
    view.reopen(SUPINO)
    view.tick(SUPINO, 1)
    expect(view.fold(SUPINO)).toBe('inProgress')
    view.tick(SUPINO, 1)
    expect(view.fold(SUPINO)).toBe('justFinished')
    view.tick(REMO, 0)
    expect(view.fold(SUPINO)).toBe('folded')
  })

  it('unticking a set of another Exercise leaves the one just finished open', () => {
    const view = sessionCard(on([{ exerciseId: SUPINO, sets: [pending(8, 60)] }, { exerciseId: REMO, sets: [done(10, 40), pending(10, 40)] }]))
    view.tick(SUPINO, 0)
    view.tick(REMO, 0)
    expect(view.fold(SUPINO)).toBe('justFinished')
  })

  it('a tick that cannot land changes nothing', () => {
    const view = sessionCard(on([{ exerciseId: SUPINO, sets: [pending(8, 60)] }, { exerciseId: REMO, sets: [pending(null, 40)] }]))
    view.tick(SUPINO, 0)
    view.tick(REMO, 0)
    expect(view.fold(SUPINO)).toBe('justFinished')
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
    expect(describeSession(blank, [], false, nameOf)).toEqual({ rows: [], tally: { done: 0, total: 0, cardioMinutes: 0, muscles: [] } })
  })

  it('a session with no Workout Day plans no Exercise', () => {
    const free = { ...mid, workoutDayId: null }
    expect(describeSession(free, plansWith(PEITO), false, nameOf).rows.flatMap((r) => (r.kind === 'exercise' ? [r.exercise.planned] : []))).toEqual([null, null, null])
  })
})
