import { describe, expect, it } from 'vitest'
import { cardioRows } from './cardioRows.ts'
import type { WorkoutAction } from './workoutReducer.ts'
import { B, P, PUSH, TODAY, created, day, ids, run } from './workoutFixtures.ts'

const target = { planId: P, blockId: B, dayId: PUSH.id }
const addCardio: WorkoutAction = { type: 'addPlannedCardio', ...target }
const setMinutes = (minutes: number): WorkoutAction => ({ type: 'setPlannedCardio', ...target, minutes })
const addExercise = (name: string, id: string): WorkoutAction => ({ type: 'addPlannedExercise', ...target, name, role: 'isolation', newExerciseId: ids.exercise(id), today: TODAY })
const kinds = (s: typeof created) => cardioRows(day(s)).map((r) => (r.kind === 'cardio' ? 'cardio' : r.exercise.exerciseId))

describe('a planned Cardio', () => {
  it('a new plan’s days start with none', () => {
    for (const d of created.plans[0].blocks[0].days) expect(d).not.toHaveProperty('cardio')
  })

  it('adds one Cardio of 30 minutes after the rows already there, and a second add does nothing', () => {
    const once = run([addCardio], created)
    expect(day(once).cardio).toEqual({ minutes: 30, at: PUSH.exercises.length })
    expect(run([setMinutes(45), addCardio], once).plans[0].blocks[0].days[0].cardio).toEqual({ minutes: 45, at: PUSH.exercises.length })
    expect(day(once, 1)).not.toHaveProperty('cardio')
  })

  it('keeps its place: an Exercise added later goes after it', () => {
    const s = run([addCardio, addExercise('Supino', 'e1')], created)
    expect(kinds(s)).toEqual([...PUSH.exercises.map((p) => p.exerciseId), 'cardio', 'e1'])
  })

  it('moves up when a row before it is removed, and stays when one after it is', () => {
    const placed = run([{ type: 'removePlannedExercise', ...target, exerciseId: PUSH.exercises[1].exerciseId }], run([addCardio, addExercise('Remo', 'e2')], created))
    expect(kinds(placed)).toEqual([PUSH.exercises[0].exerciseId, ...PUSH.exercises.slice(2).map((p) => p.exerciseId), 'cardio', 'e2'])
    expect(kinds(run([{ type: 'removePlannedExercise', ...target, exerciseId: ids.exercise('e2') }], placed)).at(-1)).toBe('cardio')
  })

  it('a swap keeps it in place', () => {
    const s = run([addExercise('Supino', 'e1'), addCardio, { type: 'swapPlannedExercise', ...target, exerciseId: PUSH.exercises[0].exerciseId, name: 'Remo', newExerciseId: ids.exercise('e2'), today: TODAY }], created)
    expect(kinds(s).at(-1)).toBe('cardio')
    expect(kinds(s)[0]).toBe('e2')
  })

  it('takes any whole number of minutes from 1, and keeps the minutes it had for 0 or a fraction', () => {
    const s = run([addCardio, setMinutes(1)], created)
    expect(day(s).cardio?.minutes).toBe(1)
    expect(day(run([setMinutes(600)], s)).cardio?.minutes).toBe(600)
    expect(run([setMinutes(0), setMinutes(-5), setMinutes(2.5)], s)).toBe(s)
  })

  it('setting minutes on a day with no Cardio adds none', () => {
    expect(day(run([setMinutes(20)], created))).not.toHaveProperty('cardio')
  })

  it('removes it, and the day reads as before', () => {
    const s = run([addCardio, { type: 'removePlannedCardio', ...target }], created)
    expect(day(s)).toEqual(PUSH)
    expect(day(s)).not.toHaveProperty('cardio')
  })

  it('a copied block carries each day’s Cardio', () => {
    const s = run([addCardio, setMinutes(15), { type: 'addBlock', planId: P, blockId: ids.block('b2'), copyOf: B }], created)
    const [a, copy] = s.plans[0].blocks
    expect(copy.days.map((d) => d.cardio)).toEqual(a.days.map((d) => d.cardio))
    expect(copy.days[0].cardio).toEqual({ minutes: 15, at: PUSH.exercises.length })
  })
})
