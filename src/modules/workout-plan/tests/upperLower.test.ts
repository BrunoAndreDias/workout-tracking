import { describe, expect, it } from 'vitest'
import { SPLITS } from '../../../domain/splits.ts'
import { blockExercises } from '../../../domain/exerciseRuns.ts'
import { ids, readValue } from '../../../domain/workoutFixtures.ts'
import type { Exercise, WorkoutPlanState } from '../../../domain/workouts.ts'
import { parseWorkoutPlans, upperLowerPlans, WORKOUT_PLANS_SCHEMA_VERSION } from '../plansDocument.ts'
import { PUSH_PULL_EXERCISES, pushPullPlans } from '../testing.ts'
import { STORED_RULES } from '../../../domain/storedRead.ts'

const V5_PLANS = 5
const V6_PLANS = 6
const EXERCISES: readonly Exercise[] = PUSH_PULL_EXERCISES.map((e) => ({ id: ids.exercise(e.id), name: e.name }))

function read(doc: unknown): WorkoutPlanState {
  return readValue(parseWorkoutPlans(doc))
}

function converted(doc = pushPullPlans(V6_PLANS)) {
  const next = upperLowerPlans(doc, read(doc), EXERCISES)
  if (!next) throw new Error('Nothing was converted')
  return next
}

const nameOf = (exercises: readonly Exercise[]) => (id: string) => exercises.find((e) => e.id === id)?.name

describe('a 3-day plan stored as Push, Pull and Full body', () => {
  it('reads as the 3-day split, still named Push and Pull until it is converted', () => {
    const [plan] = read(pushPullPlans(V6_PLANS)).plans
    expect(plan.split).toBe('ulf')
    expect(plan.blocks[0].days.map((d) => d.name)).toEqual(['Push', 'Pull', 'Full body'])
  })

  it('becomes Upper, Lower and Full body in every block, each day keeping its id', () => {
    const [plan] = converted().plans
    expect(plan.blocks.map((b) => b.days.map((d) => [d.id, d.name]))).toEqual([
      [['a-push', 'Upper'], ['a-pull', 'Lower'], ['a-full', 'Full body']],
      [['b-push', 'Upper'], ['b-pull', 'Lower'], ['b-full', 'Full body']],
    ])
  })

  it('fills Upper and Lower from the template, at its roles, 3 sets and the role’s reps, and drops the swaps those days held', () => {
    const next = converted()
    const named = nameOf(next.exercises)
    for (const block of next.plans[0].blocks) {
      const [upper, lower] = block.days
      expect([upper, lower].map((d) => d.exercises.map((p) => [p.role, p.sets]))).toEqual([0, 1].map((i) => SPLITS.ulf.days[i].slots.map((s) => [s.role, 3])))
      expect(upper.exercises.map((p) => named(p.exerciseId))).toEqual(['Flat Barbell Bench Press', 'Bent Over Barbell Rows', 'Standing Overhead Barbell Press', 'Pull-Ups', 'Dumbbell Lateral Raises', 'Standing Barbell Curls', 'Cable Press-Downs', 'Cable Crunches'])
      expect(lower.exercises.map((p) => named(p.exerciseId))).toEqual(['Barbell Squats', 'Barbell Romanian Deadlifts', 'Leg Press', 'Leg Curls', 'Leg Extensions', 'Standing Calf Raises', 'Hanging Leg Raises'])
      expect(upper.exercises[0].reps).toEqual({ min: 6, max: 8 })
      expect(lower.exercises.at(-1)?.reps).toEqual({ min: 10, max: 15 })
      expect(blockExercises(block)).not.toContain('supino')
    }
  })

  it('keeps the Full body day and each day’s Cardio as they were', () => {
    const before = read(pushPullPlans(V6_PLANS)).plans[0]
    const [plan] = converted().plans
    expect(plan.blocks.map((b) => b.days[2])).toEqual(before.blocks.map((b) => b.days[2]))
    expect(plan.blocks[0].days[1].cardio).toEqual({ minutes: 20, at: 5 })
    expect(plan.blocks[0].days[0]).not.toHaveProperty('cardio')
  })

  it('uses the Exercises the user already has by name, and adds each missing one once across blocks', () => {
    const next = converted()
    expect(next.plans[0].blocks[0].days[0].exercises[0].exerciseId).toBe('old-bench')
    expect(next.exercises.slice(0, EXERCISES.length)).toEqual(EXERCISES)
    expect(next.exercises.slice(EXERCISES.length)).toEqual([
      { id: 'upper-lower-standing-overhead-barbell-press', name: 'Standing Overhead Barbell Press' },
      { id: 'upper-lower-leg-press', name: 'Leg Press' },
      { id: 'upper-lower-leg-curls', name: 'Leg Curls' },
      { id: 'upper-lower-leg-extensions', name: 'Leg Extensions' },
      { id: 'upper-lower-standing-calf-raises', name: 'Standing Calf Raises' },
    ])
  })

  it('adds a missing Exercise under a free id when the one it would take is used', () => {
    const taken = [...EXERCISES, { id: ids.exercise('upper-lower-leg-press'), name: 'Prensa' }]
    const next = upperLowerPlans(pushPullPlans(V6_PLANS), read(pushPullPlans(V6_PLANS)), taken)
    expect(next?.exercises.find((e) => e.name === 'Leg Press')?.id).toBe('upper-lower-leg-press-2')
  })

  it('keeps the run of an Exercise the block still plans, starts one for each new Exercise at its role’s length, and ends the dropped ones', () => {
    const [block] = converted().plans[0].blocks
    const runOf = (id: string) => block.runs.find((r) => r.exerciseId === id)
    expect(block.runs.map((r) => r.exerciseId).toSorted()).toEqual(blockExercises(block).toSorted())
    expect([runOf('old-bench'), runOf('old-raises'), runOf('old-squats')]).toEqual([
      { exerciseId: 'old-bench', weeks: null, since: '2026-09-07' },
      { exerciseId: 'old-raises', weeks: 12, since: '2026-09-07' },
      { exerciseId: 'old-squats', weeks: 12, since: '2026-09-07' },
    ])
    expect(runOf('upper-lower-leg-press')).toEqual({ exerciseId: 'upper-lower-leg-press', weeks: 12, since: '2026-12-13' })
    expect([runOf('supino'), runOf('old-flyes')]).toEqual([undefined, undefined])
  })

  it('leaves a 4-day plan, the active plan and the cycle start as they were', () => {
    const before = read(pushPullPlans(V6_PLANS))
    const next = converted()
    expect(next.plans[1]).toEqual(before.plans[1])
    expect([next.activePlanId, next.plans[0].start]).toEqual([before.activePlanId, before.plans[0].start])
  })

  it('converts a version 5 document too', () => {
    expect(converted(pushPullPlans(V5_PLANS)).plans[0].blocks[0].days.map((d) => d.name)).toEqual(['Upper', 'Lower', 'Full body'])
  })
})

describe('plans that need no conversion', () => {
  it('a current document is read as it is, and its 3-day split is no longer Push, Pull and Full body', () => {
    const current = converted()
    const doc = JSON.parse(JSON.stringify({ version: WORKOUT_PLANS_SCHEMA_VERSION, plans: current.plans, activePlanId: current.activePlanId }))
    expect(upperLowerPlans(doc, read(doc), current.exercises)).toBeNull()
    expect(parseWorkoutPlans({ ...doc, plans: [{ ...doc.plans[0], split: 'ppf' }] })).toEqual({ kind: 'refused', rule: STORED_RULES.shape })
  })

  it('an older document with no 3-day plan is left alone', () => {
    const doc = { ...pushPullPlans(V6_PLANS), plans: [pushPullPlans(V6_PLANS).plans[1]], activePlanId: 'quatro' }
    expect(upperLowerPlans(doc, read(doc), EXERCISES)).toBeNull()
  })
})
