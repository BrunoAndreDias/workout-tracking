import { describe, expect, it } from 'vitest'
import { B, P, TODAY, ids } from '../../../domain/workoutFixtures.ts'
import { created } from './planFixtures.ts'
import { NO_PLANS, plansAfter } from '../plansAfter.ts'

describe('a new plan’s block comes from its split’s template', () => {
  it('fills every day, with 3 sets at the role’s rep range, the role’s run of weeks, not light, over 8 weeks', () => {
    const [block] = created.plans[0].blocks
    expect(block.days.map((d) => d.id)).toEqual(['b1-d1', 'b1-d2', 'b1-d3'])
    expect(block.days[0].exercises[0]).toEqual({ exerciseId: 'b1-flat-barbell-bench-press', role: 'main', sets: 3, reps: { min: 6, max: 8 } })
    expect(block.days[0].exercises.map((p) => [p.role, block.runs.find((r) => r.exerciseId === p.exerciseId)?.weeks])).toEqual([
      ['main', null],
      ['main', null],
      ['secondary', 8],
      ['secondary', 8],
      ['isolation', 8],
      ['isolation', 8],
      ['isolation', 8],
      ['abs', 8],
    ])
    expect(block.light).toBe(false)
    expect(block.weeks).toBe(8)
    expect(created.exercises.find((e) => e.id === 'b1-pull-ups')?.name).toBe('Pull-Ups')
  })

  it('uses an Exercise the user already has under that name, and adds each new one once across days', () => {
    const mine = { id: ids.exercise('mine'), name: 'flat barbell bench press' }
    const s = plansAfter([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ulf', today: TODAY }], { ...NO_PLANS, exercises: [mine] })
    const [block] = s.plans[0].blocks
    expect(block.days[0].exercises[0].exerciseId).toBe('mine')
    expect(block.days[2].exercises[0].exerciseId).toBe('mine')
    expect(s.exercises.filter((e) => e.name === 'Bent Over Barbell Rows')).toHaveLength(1)
    expect(new Set(s.exercises.map((e) => e.id)).size).toBe(s.exercises.length)
  })
})
