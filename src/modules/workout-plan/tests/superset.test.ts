import { describe, expect, it } from 'vitest'
import { B, ids, P, TODAY } from '../../../domain/workoutFixtures.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { mergePlans } from '../plansMerge.ts'
import { changePlans } from '../planChange.ts'
import type { PlanChange, PlansAndExercises } from '../planChange.ts'
import { plansAfter } from '../plansAfter.ts'
import { hasNextToJoin, plannedRows } from '../plannedSuperset.ts'
import { parseWorkoutPlans, plansToDoc } from '../plansDocument.ts'
import { UPPER, created, day, storedPlans } from './planFixtures.ts'
import { block, cycle, readValue } from '../../../domain/workoutFixtures.ts'

const [BENCH, ROWS, PRESS, PULL_UPS, RAISES, CURLS, PRESSDOWNS, CRUNCHES] = UPPER.exercises.map((p) => p.exerciseId)
const at = { planId: P, blockId: B, dayId: UPPER.id }
const join = (exerciseId: ExerciseId): PlanChange => ({ type: 'joinPlannedSuperset', ...at, exerciseId })
const leave = (exerciseId: ExerciseId): PlanChange => ({ type: 'leavePlannedSuperset', ...at, exerciseId })
const after = (changes: readonly PlanChange[], from: PlansAndExercises = created) => plansAfter(changes, from)
const supersets = (state: PlansAndExercises) => day(state).supersets

describe('a superset on a Workout Day', () => {
  it('a new plan’s days have none', () => {
    expect(created.plans[0].blocks[0].days.every((d) => d.supersets === undefined)).toBe(true)
  })

  it('joins a Planned Exercise with the one that follows it', () => {
    expect(supersets(after([join(CURLS)]))).toEqual([[CURLS, PRESSDOWNS]])
  })

  it('joining an Exercise already in a superset with its neighbour extends that superset', () => {
    const two = after([join(CURLS)])
    expect(supersets(after([join(RAISES)], two))).toEqual([[RAISES, CURLS, PRESSDOWNS]])
    expect(supersets(after([join(PULL_UPS), join(RAISES)]))).toEqual([[PULL_UPS, RAISES, CURLS]])
  })

  it('joining the Exercise before a superset puts it at the front, and one between two supersets makes them one', () => {
    const apart = after([join(BENCH), join(PRESS)])
    expect(supersets(apart)).toEqual([[BENCH, ROWS], [PRESS, PULL_UPS]])
    expect(supersets(after([join(ROWS)], apart))).toEqual([[BENCH, ROWS, PRESS, PULL_UPS]])
  })

  it('offers no join for the last Planned Exercise, nor across a Cardio, nor inside one superset', () => {
    const withCardio = after([{ type: 'addPlannedCardio', ...at }])
    expect(hasNextToJoin(day(created), CRUNCHES)).toBe(false)
    expect(hasNextToJoin(day(created), CURLS)).toBe(true)
    expect(hasNextToJoin(day(withCardio), CRUNCHES)).toBe(false)
    const trimmed = after([PRESS, PULL_UPS, RAISES, CURLS, PRESSDOWNS, CRUNCHES].map((exerciseId): PlanChange => ({ type: 'removePlannedExercise', ...at, exerciseId })))
    const midCardio = after([{ type: 'addPlannedCardio', ...at }, { type: 'addPlannedExercise', ...at, name: 'Supino', newExerciseId: ids.exercise('e-supino'), today: TODAY }], trimmed)
    expect(hasNextToJoin(day(midCardio), ROWS)).toBe(false)
    expect(changePlans(midCardio, join(ROWS))).toEqual({ kind: 'unchanged' })
    expect(hasNextToJoin(day(after([join(BENCH)])), BENCH)).toBe(false)
  })

  it('a join with no Planned Exercise after it, or for an Exercise the day does not plan, changes nothing', () => {
    expect(changePlans(created, join(CRUNCHES))).toEqual({ kind: 'unchanged' })
    expect(changePlans(created, join(ids.exercise('nobody')))).toEqual({ kind: 'unchanged' })
  })

  it('leaving takes the Exercise out, and a superset left with one is no superset', () => {
    const three = after([join(RAISES), join(CURLS)])
    expect(supersets(after([leave(RAISES)], three))).toEqual([[CURLS, PRESSDOWNS]])
    expect(supersets(after([leave(PRESSDOWNS)], three))).toEqual([[RAISES, CURLS]])
    const two = after([join(CURLS)])
    const left = after([leave(CURLS)], two)
    expect(day(left)).not.toHaveProperty('supersets')
    expect(changePlans(left, leave(CURLS))).toEqual({ kind: 'unchanged' })
  })

  it('leaving from the middle of a superset splits it, and a part left alone is no superset', () => {
    const four = after([join(PULL_UPS), join(RAISES), join(CURLS)])
    expect(supersets(four)).toEqual([[PULL_UPS, RAISES, CURLS, PRESSDOWNS]])
    expect(supersets(after([leave(RAISES)], four))).toEqual([[CURLS, PRESSDOWNS]])
    expect(supersets(after([leave(CURLS)], after([join(RAISES), join(CURLS)])))).toBeUndefined()
  })

  it('swapping an Exercise keeps its place in the superset', () => {
    const two = after([join(CURLS)])
    const swapped = after([{ type: 'swapPlannedExercise', ...at, exerciseId: CURLS, name: 'Hammer Curls Novo', newExerciseId: ids.exercise('e-hammer'), today: TODAY }], two)
    expect(supersets(swapped)).toEqual([['e-hammer', PRESSDOWNS]])
    const everywhere = after([{ type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: PRESSDOWNS, name: 'Skull Crushers', newExerciseId: ids.exercise('e-skull'), today: TODAY }], two)
    expect(supersets(everywhere)).toEqual([[CURLS, 'e-skull']])
  })

  it('removing an Exercise takes it out of its superset, and one left alone is no superset', () => {
    const three = after([join(RAISES), join(CURLS)])
    expect(supersets(after([{ type: 'removePlannedExercise', ...at, exerciseId: CURLS }], three))).toEqual([[RAISES, PRESSDOWNS]])
    const two = after([join(CURLS)])
    const removed = after([{ type: 'removePlannedExercise', ...at, exerciseId: PRESSDOWNS }], two)
    expect(day(removed)).not.toHaveProperty('supersets')
    expect(day(removed).exercises.map((p) => p.exerciseId)).toContain(CURLS)
  })

  it('copying a block copies its days’ supersets', () => {
    const copied = after([join(CURLS), { type: 'addBlock', planId: P, blockId: ids.block('b9'), copyOf: B }])
    expect(copied.plans[0].blocks[1].days[0].supersets).toEqual([[CURLS, PRESSDOWNS]])
  })

  it('changes nothing in the Exercise Runs', () => {
    expect(after([join(CURLS)]).plans[0].blocks[0].runs).toEqual(created.plans[0].blocks[0].runs)
  })

  it('groups a superset’s rows in the day’s order', () => {
    const rows = plannedRows(day(after([join(CURLS)])))
    expect(rows.map((r) => (r.kind === 'superset' ? r.exercises.map((p) => p.exerciseId) : r.kind))).toEqual([...Array(5).fill('exercise'), [CURLS, PRESSDOWNS], 'exercise'])
  })
})

describe('a stored superset', () => {
  const rich = after([join(CURLS)])
  interface Doc {
    version: number
    plans: { blocks: { days: object[] }[] }[]
    activePlanId: unknown
  }
  const stored = (state: PlansAndExercises, version?: number): Doc => {
    const { plans, activePlanId } = plansToDoc(state)
    const doc: Doc = JSON.parse(JSON.stringify(storedPlans(plans, activePlanId)))
    return version === undefined ? doc : { ...doc, version }
  }
  const withDay = (state: PlansAndExercises, edit: object) => {
    const doc = stored(state)
    const plan = doc.plans[0]
    return { ...doc, plans: [{ ...plan, blocks: [{ ...plan.blocks[0], days: [{ ...plan.blocks[0].days[0], ...edit }, ...plan.blocks[0].days.slice(1)] }] }] }
  }

  it('reads back as it was written', () => {
    expect(readValue(parseWorkoutPlans(stored(rich))).plans[0].blocks[0].days[0].supersets).toEqual([[CURLS, PRESSDOWNS]])
  })

  it('writes no key for a day with none', () => {
    expect(JSON.stringify(stored(created))).not.toContain('supersets')
  })

  it('a document stored at the previous version reads forward with no superset, and one of its keys is not read', () => {
    const old = withDay(created, { supersets: [[CURLS, PRESSDOWNS]] })
    const read = readValue(parseWorkoutPlans({ ...old, version: 10 }))
    expect(read.plans[0].blocks[0].days[0].supersets).toBeUndefined()
  })

  it.each([
    ['a superset of one Exercise', [[CURLS]]],
    ['an empty list of supersets', []],
    ['an empty superset', [[]]],
    ['an Exercise the day does not plan', [[CURLS, 'nobody']]],
    ['Exercises not next to each other', [[RAISES, PRESSDOWNS]]],
    ['Exercises in the wrong order', [[PRESSDOWNS, CURLS]]],
    ['an Exercise in two supersets', [[RAISES, CURLS], [CURLS, PRESSDOWNS]]],
    ['an Exercise twice in one superset', [[CURLS, CURLS]]],
  ])('refuses a stored day with %s', (_, list) => {
    expect(parseWorkoutPlans(withDay(created, { supersets: list }))).toEqual({ kind: 'refused', rule: expect.stringContaining('superset') })
  })

  it.each([
    ['not a list', 'sim'],
    ['a list of names that are not Exercise ids', [[1, 2]]],
  ])('refuses a stored day whose supersets are %s', (_, list) => {
    expect(parseWorkoutPlans(withDay(created, { supersets: list })).kind).toBe('refused')
  })

  it('refuses a stored day with a Cardio between the Exercises of a superset', () => {
    expect(parseWorkoutPlans(withDay(rich, { cardio: { minutes: 20, at: 6 } }))).toMatchObject({ kind: 'refused', rule: expect.stringContaining('Cardio') })
    expect(parseWorkoutPlans(withDay(rich, { cardio: { minutes: 20, at: 5 } })).kind).toBe('read')
  })
})

describe('a superset in a Backup merge', () => {
  it('follows the Exercise ids the merge maps', () => {
    const rest = (id: string) => ({ id: ids.day(id), name: id, exercises: [] })
    const day = { ...UPPER, id: ids.day('d-file'), supersets: [[CURLS, PRESSDOWNS]] }
    const theirs = { ...cycle(null, [block('b-file', 4, [day, rest('d-2'), rest('d-3')])], 'b-file'), id: ids.plan('p-file') }
    const merged = mergePlans({ plans: [], activePlanId: null }, [theirs], (id) => (id === CURLS ? ids.exercise('mapped-curls') : id))
    if (merged.kind !== 'accepted') throw new Error(merged.rule)
    expect(merged.plans.plans[0].blocks[0].days[0].supersets).toEqual([['mapped-curls', PRESSDOWNS]])
  })
})
