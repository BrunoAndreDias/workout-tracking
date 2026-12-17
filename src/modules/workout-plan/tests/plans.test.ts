import { describe, expect, it } from 'vitest'
import { findDay } from '../../../domain/workouts.ts'
import { changePlans } from '../planChange.ts'
import type { PlanChange } from '../planChange.ts'
import { date, P, B, TODAY, ids } from '../../../domain/workoutFixtures.ts'
import { BENCH, UPPER, created, day } from './planFixtures.ts'
import { plansAfter } from '../plansAfter.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'

describe('Workout Plans', () => {
  it('a new plan is its split’s template in one 12-week Bloco A with a light week every 6th, started the day it is created, and becomes the active plan', () => {
    const plan = created.plans[0]
    expect(plan).toMatchObject({ id: 'p1', name: 'Força', split: 'ulf', start: { blockId: B, since: TODAY } })
    expect(plan.blocks.map((b) => [b.id, b.name, b.weeks, b.lightEvery])).toEqual([['b1', 'Bloco A', 12, 6]])
    expect(plan.blocks[0].days.map((d) => [d.id, d.name])).toEqual([
      ['b1-d1', 'Upper'],
      ['b1-d2', 'Lower'],
      ['b1-d3', 'Full body'],
    ])
    expect(created.exercises.find((e) => e.id === BENCH)?.name).toBe('Flat Barbell Bench Press')
    expect(created.activePlanId).toBe('p1')
  })

  it('trims a new plan’s name and refuses a blank one', () => {
    const create = (name: string): PlanChange => ({ type: 'createPlan', planId: ids.plan('p2'), blockId: ids.block('b2'), name, split: 'ul', layout: 'varied', today: TODAY })
    expect(changePlans(created, create(' \t ')).kind).toBe('refused')
    expect(plansAfter([create('  Outro ')], created).plans[1].name).toBe('Outro')
  })

  it('trims a plan or block rename and refuses a blank one', () => {
    const renamed = plansAfter([{ type: 'renamePlan', planId: P, name: ' Hipertrofia ' }, { type: 'renameBlock', planId: P, blockId: B, name: ' Base  ' }], created)
    expect([renamed.plans[0].name, renamed.plans[0].blocks[0].name]).toEqual(['Hipertrofia', 'Base'])
    expect(changePlans(renamed, { type: 'renamePlan', planId: P, name: '  ' }).kind).toBe('refused')
    expect(changePlans(renamed, { type: 'renameBlock', planId: P, blockId: B, name: '' }).kind).toBe('refused')
  })

  it('says a change that leaves the plans as they were changed nothing, so a caller keeps its state', () => {
    expect(changePlans(created, { type: 'activatePlan', planId: P })).toEqual({ kind: 'unchanged' })
    expect(changePlans(created, { type: 'renamePlan', planId: P, name: 'Outro' }).kind).toBe('accepted')
  })

  it('a second plan reuses the Exercises the first one created', () => {
    const two = plansAfter([{ type: 'createPlan', planId: ids.plan('p2'), blockId: ids.block('b2'), name: 'Outro', split: 'ul', layout: 'varied', today: TODAY }], created)
    expect(two.plans[1].blocks[0].days.map((d) => d.name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B'])
    expect(two.plans[1].blocks[0].days[0].exercises[0].exerciseId).toBe(BENCH)
    expect(new Set(two.exercises.map((e) => e.name)).size).toBe(two.exercises.length)
  })

  it('adds an Exercise with its starting role’s rep range, reusing one named the same ignoring case', () => {
    const s = plansAfter(
      [
        { type: 'addPlannedExercise', planId: P, blockId: B, dayId: UPPER.id, name: ' Supino ', newExerciseId: ids.exercise('e1'), today: TODAY },
        { type: 'addPlannedExercise', planId: P, blockId: B, dayId: day(created, 1).id, name: 'supino', newExerciseId: ids.exercise('e2'), today: TODAY },
      ],
      created,
    )
    expect(day(s).exercises.slice(UPPER.exercises.length)).toEqual([{ exerciseId: 'e1', role: 'isolation', sets: 3, reps: { min: 10, max: 15 } }])
    expect(s.exercises.at(-1)).toEqual({ id: 'e1', name: 'Supino' })
    expect(day(s, 1).exercises.at(-1)?.exerciseId).toBe('e1')
  })

  it('picks an added Exercise’s starting role from its name: Abs for core work, Secundário for a catalog compound, Isolamento otherwise', () => {
    const names = ['Planks', 'Leg Press', 'Hammer Curls', 'Remo do Bruno']
    const s = plansAfter(
      names.map((name, i): PlanChange => ({ type: 'addPlannedExercise', planId: P, blockId: B, dayId: UPPER.id, name, newExerciseId: ids.exercise(`n${i}`), today: TODAY })),
      created,
    )
    expect(day(s).exercises.slice(UPPER.exercises.length).map((p) => [p.role, p.reps])).toEqual([
      ['abs', { min: 10, max: 15 }],
      ['secondary', { min: 8, max: 10 }],
      ['isolation', { min: 10, max: 15 }],
      ['isolation', { min: 10, max: 15 }],
    ])
  })

  it('swapping keeps the role, sets, reps and place, and is refused when the new Exercise is already in the day', () => {
    const edited = plansAfter([{ type: 'setPlannedExercise', planId: P, blockId: B, dayId: UPPER.id, planned: { ...UPPER.exercises[0], sets: 5 } }], created)
    const swapped = plansAfter([{ type: 'swapPlannedExercise', planId: P, blockId: B, dayId: UPPER.id, exerciseId: BENCH, name: 'Flat Dumbbell Bench Press', newExerciseId: ids.exercise('db'), today: TODAY }], edited)
    expect(day(swapped).exercises[0]).toEqual({ exerciseId: 'db', role: 'main', sets: 5, reps: { min: 6, max: 8 } })
    expect(day(swapped).exercises.slice(1)).toEqual(UPPER.exercises.slice(1))
    const into = UPPER.exercises[1].exerciseId
    const same = changePlans(created, { type: 'swapPlannedExercise', planId: P, blockId: B, dayId: UPPER.id, exerciseId: BENCH, name: expectPresent(created.exercises.find((e) => e.id === into)).name, newExerciseId: ids.exercise('x'), today: TODAY })
    expect(same.kind).toBe('refused')
  })

  it('deleting the active plan activates the next one, and the last leaves none', () => {
    const two = plansAfter([{ type: 'createPlan', planId: ids.plan('p2'), blockId: ids.block('b2'), name: 'Outro', split: 'ul', layout: 'varied', today: TODAY }], created)
    expect(two.activePlanId).toBe('p2')
    const one = plansAfter([{ type: 'deletePlan', planId: ids.plan('p2') }], two)
    expect(one.activePlanId).toBe('p1')
    expect(plansAfter([{ type: 'deletePlan', planId: P }], one).activePlanId).toBe(null)
  })

  it('a new block copies the selected one, its days under new ids, and takes the next free letter', () => {
    const s = plansAfter(
      [
        { type: 'setBlockWeeks', planId: P, blockId: B, weeks: 3 },
        { type: 'setBlockLightEvery', planId: P, blockId: B, lightEvery: 4 },
        { type: 'addBlock', planId: P, blockId: ids.block('b2'), copyOf: B },
        { type: 'renameBlock', planId: P, blockId: ids.block('b2'), name: 'Bloco C' },
        { type: 'addBlock', planId: P, blockId: ids.block('b3'), copyOf: ids.block('gone') },
      ],
      created,
    )
    const [a, c] = s.plans[0].blocks
    expect(s.plans[0].blocks.map((b) => [b.id, b.name, b.weeks])).toEqual([
      ['b1', 'Bloco A', 3],
      ['b2', 'Bloco C', 3],
    ])
    expect(c.lightEvery).toBe(4)
    expect(c.days.map((d) => d.id)).toEqual(['b2-d1', 'b2-d2', 'b2-d3'])
    expect(c.days.map((d) => d.exercises)).toEqual(a.days.map((d) => d.exercises))
    expect(findDay(s.plans, ids.day('b2-d1'))?.name).toBe('Upper')
  })

  it('Semanas leves sets a block’s light weeks off, every X weeks or every week, 1 to 52, and its weeks change nothing else', () => {
    const lightEvery = (every: number | null) => plansAfter([{ type: 'setBlockLightEvery', planId: P, blockId: B, lightEvery: every }], created).plans[0].blocks[0].lightEvery
    expect([null, 1, 4, 52].map(lightEvery)).toEqual([null, 1, 4, 52])
    for (const every of [0, 53, 2.5]) expect(changePlans(created, { type: 'setBlockLightEvery', planId: P, blockId: B, lightEvery: every }).kind).toBe('refused')
    const light = plansAfter([{ type: 'setBlockLightEvery', planId: P, blockId: B, lightEvery: 1 }], created)
    const resized = plansAfter(
      [
        { type: 'setBlockWeeks', planId: P, blockId: B, weeks: 3 },
      ],
      light,
    )
    expect(resized.plans[0].blocks[0]).toEqual({ ...light.plans[0].blocks[0], weeks: 3 })
    for (const weeks of [0, 53]) expect(changePlans(resized, { type: 'setBlockWeeks', planId: P, blockId: B, weeks }).kind).toBe('refused')
  })

  it('removing the block the cycle started on moves the start to the first block left, keeping its date, and the last block stays', () => {
    const since = date('2026-10-05')
    const two = plansAfter(
      [
        { type: 'addBlock', planId: P, blockId: ids.block('b2'), copyOf: B },
        { type: 'setCycleStart', planId: P, blockId: B, since },
        { type: 'removeBlock', planId: P, blockId: B },
      ],
      created,
    )
    expect(two.plans[0].blocks.map((b) => b.id)).toEqual(['b2'])
    expect(two.plans[0].start).toEqual({ blockId: 'b2', since })
    expect(changePlans(two, { type: 'removeBlock', planId: P, blockId: ids.block('b2') }).kind).toBe('refused')
  })
})
