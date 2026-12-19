import { describe, expect, it } from 'vitest'
import { DEFAULT_PROGRESSION, NIVEIS } from '../../../domain/progression.ts'
import { block, cycle, date, done, ids, note, PEITO, pending, REMO, session, SQUAT, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { SessionCardio, SessionExercise, WorkoutDay, WorkoutSession } from '../../../domain/workouts.ts'
import { describeSession, foldOf, foldsAfter, foldsAtStart } from '../sessionCard.ts'
import type { CardFolds, CardRow, ExerciseFold, ExerciseRow, FoldEvent } from '../sessionCard.ts'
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
const card = (s: WorkoutSession) => describeSession(s, plansWith(PEITO), () => false, DEFAULT_PROGRESSION.rir, nameOf)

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
    expect([REMO, SUPINO, SQUAT].map((id) => lift(rows, id).target?.aim?.split(' · ').at(-1) ?? null)).toEqual(['RIR 1–2', 'RIR 2', null])
  })

  it('names the current Nível’s target for an Exercise with no kept target, and leaves a kept target alone', () => {
    const { rows } = describeSession(mid, plansWith(PEITO), () => false, NIVEIS[2]?.rir ?? DEFAULT_PROGRESSION.rir, nameOf)
    expect([REMO, SUPINO].map((id) => lift(rows, id).target?.aim?.split(' · ').at(-1))).toEqual(['RIR 1–2', 'RIR 1–2'])
    expect(lift(rows, SUPINO).dial.filter((d) => d.inTarget).map((d) => d.rir)).toEqual([1, 2])
    expect(lift(rows, SUPINO).dial.map((d) => d.rir)).toEqual([0, 1, 2, 3, 4, 5])
  })

  it('in a light block, an Exercise that kept no target names its Role’s light target, and one that kept one keeps it', () => {
    const { rows } = describeSession(mid, plansWith(PEITO), () => true, DEFAULT_PROGRESSION.rir, nameOf)
    expect([REMO, SUPINO].map((id) => lift(rows, id).target?.aim?.split(' · ').at(-1))).toEqual(['RIR 1–2', 'RIR 4'])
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

  it('carries the Exercise Note', () => {
    expect(lift(card(mid).rows, REMO).note).toEqual(note('Ombro'))
  })

  const startedAt = (kg: number | null, reps: number, reason: string) => lift(card(on([{ exerciseId: REMO, sets: [pending(reps, kg)], target: { ...target, kg, reps }, reason }])).rows, REMO).target

  it('shows today’s target with the difference from last time, the last session, and keeps the change and the aim for the reason', () => {
    expect(startedAt(50, 6, 'Sobram repetições acima de 6–8: sobe para 50 kg\nÚltima 47,5 kg × 10/9/8')).toEqual({
      today: 'Hoje 50 kg × 6',
      badge: '+2,5 kg',
      last: 'Última vez 47,5 kg × 10, 9, 8',
      change: 'Sobram repetições acima de 6–8: sobe para 50 kg',
      aim: 'alvo 10–15 · RIR 1–2',
    })
  })

  it('the badge names the kg first, then the reps against the last set, and nothing when both match', () => {
    expect(startedAt(57.5, 8, 'Com este esforço ficarias abaixo de 6–8: desce para 57,5 kg\nÚltima 60 kg × 5')?.badge).toBe('−2,5 kg')
    expect(startedAt(60, 8, '\nÚltima 60 kg × 8/7')?.badge).toBe('+1 rep')
    expect(startedAt(60, 9, '\nÚltima 60 kg × 7')?.badge).toBe('+2 reps')
    expect(startedAt(60, 7, 'Chegou à falha: faz 7 com 60 kg\nÚltima 60 kg × 8')?.badge).toBe('−1 rep')
    expect(startedAt(60, 8, '\nÚltima 60 kg × 8')?.badge).toBeNull()
  })

  it('a bodyweight Exercise reads its load as bodyweight, and its first kilo as a kg rise', () => {
    expect(startedAt(null, 9, '\nÚltima peso corporal × 10/9/8')).toMatchObject({ today: 'Hoje peso corporal × 9', badge: '+1 rep', last: 'Última vez peso corporal × 10, 9, 8' })
    expect(startedAt(1, 8, 'Sobram repetições acima de 6–8: junta 1 kg ao peso corporal\nÚltima peso corporal × 10')?.badge).toBe('+1 kg')
  })

  it('with no difference, the badge is a short word for the reason', () => {
    const word = (change: string) => startedAt(60, 8, `${change}\nÚltima 60 kg × 8`)?.badge
    expect(['Dor 6 no último treino: mantém 60 kg × 8', 'Semana leve: alvo RIR 4. Mais duro do que o alvo: mantém 60 kg × 8', 'Volta ao alvo RIR 2', 'Novo alvo: RIR 0–3', 'Mais duro do que o alvo: mantém 60 kg × 8', 'Se o próximo treino também ficar abaixo de 6–8, desce para 57,5 kg'].map(word)).toEqual([
      'Dor',
      'Semana leve',
      'Volta ao alvo',
      'Novo alvo',
      'Mais duro',
      'Aviso',
    ])
  })

  it('shows the range and the RIR Target alone for a planned Exercise with no earlier session, and nothing for one added by hand', () => {
    const { rows } = card(on([{ exerciseId: SUPINO, sets: [pending(null, null)] }, { exerciseId: SQUAT, sets: [pending(null, null)] }]))
    expect(lift(rows, SUPINO).target).toEqual({ today: null, badge: null, last: null, change: null, aim: 'alvo 6–8 · RIR 2' })
    expect(lift(rows, SQUAT).target).toBeNull()
  })

  it('shows a reason saved before the last-session line as the change, as saved, under a badge that points to it', () => {
    const old = startedAt(40, 10, 'Última: 40 kg × 10 · alvo 1–2. Faz 10 com 40 kg.')
    expect(old).toMatchObject({ today: 'Hoje 40 kg × 10', badge: 'Porquê', last: null, change: 'Última: 40 kg × 10 · alvo 1–2. Faz 10 com 40 kg.' })
  })

  it('shows the rep range the session saved at its start, not the plan as edited since, and no plan for an Exercise added by hand', () => {
    const kept = { role: 'isolation', sets: 3, reps: { min: 12, max: 15 } } as const
    const started = { ...on([{ exerciseId: REMO, sets: [pending(12, 20)], planned: kept }, { exerciseId: SQUAT, sets: [pending(null, null)] }]), dayName: 'Peito' }
    const edited = { ...PEITO, exercises: [{ ...PEITO.exercises[1], sets: 5, reps: { min: 6, max: 8 } }, { exerciseId: SQUAT, role: 'main', sets: 4, reps: { min: 3, max: 5 } }] } as const
    const { rows } = describeSession(started, plansWith(edited), () => false, DEFAULT_PROGRESSION.rir, nameOf)
    expect(lift(rows, REMO).target?.aim).toBe('alvo 12–15 · RIR 0–3')
    expect(lift(rows, SQUAT).target).toBeNull()
    expect(lift(describeSession(started, [], () => false, DEFAULT_PROGRESSION.rir, nameOf).rows, REMO).target?.aim).toBe('alvo 12–15 · RIR 0–3')
  })

  it('a session saved before it kept its plan shows the plan as it stands now', () => {
    const edited = { ...PEITO, exercises: [{ ...PEITO.exercises[1], reps: { min: 6, max: 8 } }] }
    expect(lift(describeSession(mid, plansWith(edited), () => false, DEFAULT_PROGRESSION.rir, nameOf).rows, REMO).target?.aim).toBe('alvo 6–8 · RIR 1–2')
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

describe('which Exercises of the card are open', () => {
  const three = on([
    { exerciseId: SUPINO, sets: [done(8, 60), pending(8, 60)] },
    { exerciseId: REMO, sets: [pending(10, 40), pending(10, 40)] },
    { exerciseId: SQUAT, sets: [pending(5, 100)] },
  ])

  function sessionCard(start: WorkoutSession) {
    let current = start
    const rows = () => card(current).rows
    let folds: CardFolds = foldsAtStart(rows())
    const after = (event: FoldEvent) => {
      folds = foldsAfter(folds, rows(), event)
    }
    return {
      tick(exerciseId: ExerciseId, index: number) {
        after({ type: 'tick', exerciseId, index })
        current = log(current, [{ type: 'setSetDone', sessionId: S1, exerciseId, index, done: !lift(rows(), exerciseId).sets[index]?.done }])
      },
      open: (exerciseId: ExerciseId) => after({ type: 'open', exerciseId }),
      fold: (exerciseId: ExerciseId) => after({ type: 'fold', exerciseId }),
      add(exercise: SessionExercise) {
        current = { ...current, exercises: [...current.exercises, exercise] }
      },
      shown: (): readonly ExerciseFold[] => [SUPINO, REMO, SQUAT].filter((id) => current.exercises.some((e) => e.exerciseId === id)).map((id) => foldOf(folds, lift(rows(), id))),
    }
  }

  it('opens only the first Exercise with a pending set when the card shows', () => {
    expect(sessionCard(three).shown()).toEqual(['open', 'folded', 'folded'])
    const firstDone = on([{ exerciseId: SUPINO, sets: [done(8, 60)] }, { exerciseId: REMO, sets: [pending(10, 40)] }, { exerciseId: SQUAT, sets: [pending(5, 100)] }])
    expect(sessionCard(firstDone).shown()).toEqual(['folded', 'open', 'folded'])
  })

  it('folds every Exercise of a session with every set done', () => {
    expect(sessionCard(on([{ exerciseId: SUPINO, sets: [done(8, 60)] }, { exerciseId: REMO, sets: [done(10, 40)] }])).shown()).toEqual(['folded', 'folded'])
  })

  it('ticking the last set keeps the Exercise open and opens the next one with a pending set', () => {
    const view = sessionCard(three)
    view.tick(SUPINO, 1)
    expect(view.shown()).toEqual(['open', 'open', 'folded'])
  })

  it('ticking a set of the next Exercise folds the finished one', () => {
    const view = sessionCard(three)
    view.tick(SUPINO, 1)
    view.tick(REMO, 0)
    expect(view.shown()).toEqual(['folded', 'open', 'folded'])
  })

  it('the next Exercise is the first one with a pending set, as the dock’s next set', () => {
    const view = sessionCard(three)
    view.open(SQUAT)
    view.tick(SQUAT, 0)
    expect(view.shown()).toEqual(['open', 'folded', 'open'])
    view.tick(SUPINO, 1)
    expect(view.shown()).toEqual(['open', 'open', 'folded'])
  })

  it('opening a folded Exercise keeps the current one open, and folding one leaves the others', () => {
    const view = sessionCard(three)
    view.open(SQUAT)
    expect(view.shown()).toEqual(['open', 'folded', 'open'])
    view.fold(SUPINO)
    expect(view.shown()).toEqual(['folded', 'folded', 'open'])
  })

  it('an Exercise opened with sets pending stays open when another is ticked', () => {
    const view = sessionCard(three)
    view.open(REMO)
    view.tick(SUPINO, 1)
    view.tick(SQUAT, 0)
    expect(view.shown()).toEqual(['folded', 'open', 'open'])
  })

  it('a finished Exercise opened again folds when a set of another Exercise is ticked', () => {
    const view = sessionCard(on([{ exerciseId: SUPINO, sets: [done(8, 60)] }, { exerciseId: REMO, sets: [pending(10, 40), pending(10, 40)] }]))
    view.open(SUPINO)
    expect(view.shown()).toEqual(['open', 'open'])
    view.tick(REMO, 0)
    expect(view.shown()).toEqual(['folded', 'open'])
  })

  it('a tick on a folded Exercise, from the dock, opens it', () => {
    const view = sessionCard(three)
    view.fold(SUPINO)
    view.tick(REMO, 0)
    expect(view.shown()).toEqual(['folded', 'open', 'folded'])
  })

  it('unticking a set reopens nothing else and folds nothing', () => {
    const view = sessionCard(three)
    view.tick(SUPINO, 1)
    view.tick(SUPINO, 0)
    expect(view.shown()).toEqual(['open', 'open', 'folded'])
  })

  it('a tick that cannot land changes nothing', () => {
    const view = sessionCard(on([{ exerciseId: SUPINO, sets: [done(8, 60)] }, { exerciseId: REMO, sets: [pending(null, 40)] }]))
    view.open(SUPINO)
    view.tick(REMO, 0)
    expect(view.shown()).toEqual(['open', 'open'])
  })

  it('an Exercise added to the session opens', () => {
    const added = sessionCard(on([{ exerciseId: SUPINO, sets: [done(8, 60)] }]))
    added.add({ exerciseId: REMO, sets: [pending(null, null)] })
    expect(added.shown()).toEqual(['folded', 'open'])
    added.fold(REMO)
    expect(added.shown()).toEqual(['folded', 'folded'])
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
    expect(describeSession(blank, [], () => false, DEFAULT_PROGRESSION.rir, nameOf)).toEqual({ rows: [], tally: { done: 0, total: 0, cardioMinutes: 0, muscles: [] } })
  })

  it('a session with no Workout Day plans no Exercise', () => {
    const free = { ...mid, workoutDayId: null }
    expect(describeSession(free, plansWith(PEITO), () => false, DEFAULT_PROGRESSION.rir, nameOf).rows.flatMap((r) => (r.kind === 'exercise' ? [r.exercise.target?.aim?.includes('alvo') ?? false] : []))).toEqual([false, false, false])
  })
})
