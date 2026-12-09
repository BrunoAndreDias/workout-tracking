import { describe, expect, it } from 'vitest'
import { findDay } from '../../../domain/workouts.ts'
import { changePlans } from '../planChange.ts'
import type { PlanChange } from '../planChange.ts'
import { date, P, B, TODAY, ids } from '../../../domain/workoutFixtures.ts'
import { BENCH, PUSH, created, day } from './planFixtures.ts'
import { plansAfter } from '../plansAfter.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'

describe('Workout Plans', () => {
  it('a new plan is its split’s template in one Bloco A, and becomes the active plan', () => {
    const plan = created.plans[0]
    expect(plan).toMatchObject({ id: 'p1', name: 'Força', split: 'ppf', start: null })
    expect(plan.blocks.map((b) => [b.id, b.name, b.weeks])).toEqual([['b1', 'Bloco A', 8]])
    expect(plan.blocks[0].days.map((d) => [d.id, d.name])).toEqual([
      ['b1-d1', 'Push'],
      ['b1-d2', 'Pull'],
      ['b1-d3', 'Full body'],
    ])
    expect(created.exercises.find((e) => e.id === BENCH)?.name).toBe('Flat Barbell Bench Press')
    expect(created.activePlanId).toBe('p1')
  })

  it('trims a new plan’s name and refuses a blank one', () => {
    const create = (name: string): PlanChange => ({ type: 'createPlan', planId: ids.plan('p2'), blockId: ids.block('b2'), name, split: 'ul', today: TODAY })
    expect(plansAfter([create(' \t ')], created)).toBe(created)
    expect(plansAfter([create('  Outro ')], created).plans[1].name).toBe('Outro')
  })

  it('trims a plan or block rename and ignores a blank one', () => {
    const renamed = plansAfter([{ type: 'renamePlan', planId: P, name: ' Hipertrofia ' }, { type: 'renameBlock', planId: P, blockId: B, name: ' Base  ' }], created)
    expect([renamed.plans[0].name, renamed.plans[0].blocks[0].name]).toEqual(['Hipertrofia', 'Base'])
    expect(plansAfter([{ type: 'renamePlan', planId: P, name: '  ' }, { type: 'renameBlock', planId: P, blockId: B, name: '' }], renamed)).toBe(renamed)
  })

  it('says a change that leaves the plans as they were changed nothing, so a caller keeps its state', () => {
    expect(changePlans(created, { type: 'activatePlan', planId: P })).toEqual({ kind: 'unchanged' })
    expect(changePlans(created, { type: 'renamePlan', planId: P, name: 'Outro' }).kind).toBe('accepted')
  })

  it('a second plan reuses the Exercises the first one created', () => {
    const two = plansAfter([{ type: 'createPlan', planId: ids.plan('p2'), blockId: ids.block('b2'), name: 'Outro', split: 'ul', today: TODAY }], created)
    expect(two.plans[1].blocks[0].days.map((d) => d.name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B'])
    expect(two.plans[1].blocks[0].days[0].exercises[0].exerciseId).toBe(BENCH)
    expect(new Set(two.exercises.map((e) => e.name)).size).toBe(two.exercises.length)
  })

  it('adds an Exercise with its starting role’s rep range, reusing one named the same ignoring case', () => {
    const s = plansAfter(
      [
        { type: 'addPlannedExercise', planId: P, blockId: B, dayId: PUSH.id, name: ' Supino ', newExerciseId: ids.exercise('e1'), today: TODAY },
        { type: 'addPlannedExercise', planId: P, blockId: B, dayId: PUSH.id, name: 'supino', newExerciseId: ids.exercise('e2'), today: TODAY },
        { type: 'addPlannedExercise', planId: P, blockId: B, dayId: PUSH.id, name: '  ', newExerciseId: ids.exercise('e3'), today: TODAY },
      ],
      created,
    )
    expect(day(s).exercises.slice(PUSH.exercises.length)).toEqual([{ exerciseId: 'e1', role: 'isolation', sets: 3, reps: { min: 10, max: 15 } }])
    expect(s.exercises.at(-1)).toEqual({ id: 'e1', name: 'Supino' })
  })

  it('picks an added Exercise’s starting role from its name: Abs for core work, Secundário for a catalog compound, Isolamento otherwise', () => {
    const names = ['Planks', 'Leg Press', 'Hammer Curls', 'Remo do Bruno']
    const s = plansAfter(
      names.map((name, i): PlanChange => ({ type: 'addPlannedExercise', planId: P, blockId: B, dayId: PUSH.id, name, newExerciseId: ids.exercise(`n${i}`), today: TODAY })),
      created,
    )
    expect(day(s).exercises.slice(PUSH.exercises.length).map((p) => [p.role, p.reps])).toEqual([
      ['abs', { min: 10, max: 15 }],
      ['secondary', { min: 8, max: 10 }],
      ['isolation', { min: 10, max: 15 }],
      ['isolation', { min: 10, max: 15 }],
    ])
  })

  it('swapping keeps the role, sets, reps and place, and does nothing when the new Exercise is already in the day', () => {
    const edited = plansAfter([{ type: 'setPlannedExercise', planId: P, blockId: B, dayId: PUSH.id, planned: { ...PUSH.exercises[0], sets: 5 } }], created)
    const swapped = plansAfter([{ type: 'swapPlannedExercise', planId: P, blockId: B, dayId: PUSH.id, exerciseId: BENCH, name: 'Flat Dumbbell Bench Press', newExerciseId: ids.exercise('db'), today: TODAY }], edited)
    expect(day(swapped).exercises[0]).toEqual({ exerciseId: 'db', role: 'main', sets: 5, reps: { min: 6, max: 8 } })
    expect(day(swapped).exercises.slice(1)).toEqual(PUSH.exercises.slice(1))
    const into = PUSH.exercises[1].exerciseId
    const same = plansAfter([{ type: 'swapPlannedExercise', planId: P, blockId: B, dayId: PUSH.id, exerciseId: BENCH, name: expectPresent(created.exercises.find((e) => e.id === into)).name, newExerciseId: ids.exercise('x'), today: TODAY }], created)
    expect(day(same)).toEqual(PUSH)
  })

  it('deleting the active plan activates the next one, and the last leaves none', () => {
    const two = plansAfter([{ type: 'createPlan', planId: ids.plan('p2'), blockId: ids.block('b2'), name: 'Outro', split: 'ul', today: TODAY }], created)
    expect(two.activePlanId).toBe('p2')
    const one = plansAfter([{ type: 'deletePlan', planId: ids.plan('p2') }], two)
    expect(one.activePlanId).toBe('p1')
    expect(plansAfter([{ type: 'deletePlan', planId: P }], one).activePlanId).toBe(null)
  })

  it('a new block copies the selected one, its days under new ids, and takes the next free letter', () => {
    const s = plansAfter(
      [
        { type: 'setBlockWeeks', planId: P, blockId: B, weeks: 3 },
        { type: 'setBlockLight', planId: P, blockId: B, light: true },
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
    expect(c.light).toBe(true)
    expect(c.days.map((d) => d.id)).toEqual(['b2-d1', 'b2-d2', 'b2-d3'])
    expect(c.days.map((d) => d.exercises)).toEqual(a.days.map((d) => d.exercises))
    expect(findDay(s.plans, ids.day('b2-d1'))?.name).toBe('Push')
  })

  it('a new plan’s block is not light; Semana leve turns it light and back, and its weeks change nothing else', () => {
    expect(created.plans[0].blocks[0].light).toBe(false)
    const light = plansAfter([{ type: 'setBlockLight', planId: P, blockId: B, light: true }], created)
    expect(light.plans[0].blocks[0].light).toBe(true)
    expect(plansAfter([{ type: 'setBlockLight', planId: P, blockId: B, light: false }], light).plans[0].blocks[0].light).toBe(false)
    const resized = plansAfter(
      [
        { type: 'setBlockWeeks', planId: P, blockId: B, weeks: 3 },
        { type: 'setBlockWeeks', planId: P, blockId: B, weeks: 0 },
        { type: 'setBlockWeeks', planId: P, blockId: B, weeks: 53 },
      ],
      light,
    )
    expect(resized.plans[0].blocks[0]).toEqual({ ...light.plans[0].blocks[0], weeks: 3 })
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
    expect(plansAfter([{ type: 'removeBlock', planId: P, blockId: ids.block('b2') }], two).plans[0].blocks.map((b) => b.id)).toEqual(['b2'])
  })
})
