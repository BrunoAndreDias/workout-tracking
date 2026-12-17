import { describe, expect, it } from 'vitest'
import { blockMuscles } from '../../../domain/muscles.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { volumeNotes } from '../../../domain/volume.ts'
import { B, P, TODAY, ids } from '../../../domain/workoutFixtures.ts'
import { created } from './planFixtures.ts'
import { NO_PLANS, plansAfter } from '../plansAfter.ts'

describe('a new plan’s block comes from its split’s template', () => {
  it('fills every day, with 3 sets at the role’s rep range, the role’s run of weeks, over 12 weeks with a light week every 6th', () => {
    const [block] = created.plans[0].blocks
    expect(block.days.map((d) => d.id)).toEqual(['b1-d1', 'b1-d2', 'b1-d3'])
    expect(block.days[0].exercises[0]).toEqual({ exerciseId: 'b1-flat-barbell-bench-press', role: 'main', sets: 3, reps: { min: 6, max: 8 } })
    expect(block.days[0].exercises.map((p) => [p.role, block.runs.find((r) => r.exerciseId === p.exerciseId)?.weeks])).toEqual([
      ['main', null],
      ['main', null],
      ['secondary', 12],
      ['secondary', 12],
      ['isolation', 12],
      ['isolation', 12],
      ['isolation', 12],
      ['abs', 12],
    ])
    expect(block.lightEvery).toBe(6)
    expect(block.weeks).toBe(12)
    expect(created.exercises.find((e) => e.id === 'b1-pull-ups')?.name).toBe('Pull-Ups')
  })

  it('uses an Exercise the user already has under that name, and adds each new one once across days', () => {
    const mine = { id: ids.exercise('mine'), name: 'flat barbell bench press' }
    const s = plansAfter([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ulf', layout: 'varied', today: TODAY }], { ...NO_PLANS, exercises: [mine] })
    const [block] = s.plans[0].blocks
    expect(block.days[0].exercises[0].exerciseId).toBe('mine')
    expect(block.days[2].exercises[0].exerciseId).toBe('mine')
    expect(s.exercises.filter((e) => e.name === 'Bent Over Barbell Rows')).toHaveLength(1)
    expect(new Set(s.exercises.map((e) => e.id)).size).toBe(s.exercises.length)
  })
})

describe('the 4-day template', () => {
  const s = plansAfter([{ type: 'createPlan', planId: P, blockId: B, name: 'Casa', split: 'ul', layout: 'varied', today: TODAY }], NO_PLANS)
  const [block] = s.plans[0].blocks
  const nameOf = (id: ExerciseId) => s.exercises.find((e) => e.id === id)?.name ?? '?'

  it('plans the home gym’s days, every Exercise at 3 sets', () => {
    expect(block.days.map((d) => [d.name, d.exercises.map((p) => `${nameOf(p.exerciseId)} (${p.role})`)])).toEqual([
      [
        'Upper A',
        [
          'Flat Barbell Bench Press (main)',
          'Bent Over Barbell Rows (main)',
          'Pull-Ups (secondary)',
          'Standing Overhead Barbell Press (secondary)',
          'Standing Barbell Curls (isolation)',
          'Cable Press-Downs (isolation)',
          'Flat Dumbbell Flyes (isolation)',
          'Dumbbell Lateral Raises (isolation)',
        ],
      ],
      [
        'Lower A',
        [
          'Barbell Squats (main)',
          'Barbell Romanian Deadlifts (main)',
          'Single-Leg Dumbbell Romanian Deadlifts (secondary)',
          'Dumbbell Step-Ups (secondary)',
          'Dumbbell Lunges (isolation)',
          'Standing Dumbbell Calf Raises (isolation)',
          'Cable Pull-Throughs (isolation)',
          'Cable Crunches (abs)',
        ],
      ],
      [
        'Upper B',
        [
          'Standing Overhead Barbell Press (main)',
          'Pull-Ups (main)',
          'Seated Cable Rows (secondary)',
          'Incline Dumbbell Bench Press (secondary)',
          'Dumbbell Lateral Raises (isolation)',
          'Hammer Curls (isolation)',
          'Overhead Cable Triceps Extensions (isolation)',
          'Dumbbell Rear Delt Flyes (isolation)',
        ],
      ],
      [
        'Lower B',
        [
          'Barbell Romanian Deadlifts (main)',
          'Barbell Squats (main)',
          'Dumbbell Split Squats (secondary)',
          'Single-Leg Dumbbell Romanian Deadlifts (secondary)',
          'Dumbbell Goblet Squats (isolation)',
          'Standing Dumbbell Calf Raises (isolation)',
          'Hanging Leg Raises (abs)',
        ],
      ],
    ])
    expect(block.days.every((d) => d.exercises.every((p) => p.sets === 3))).toBe(true)
  })

  it('plans each group’s week with indirect sets at half, the glutes above the Reference Range and the back 1.5 times the chest', () => {
    const { muscles } = blockMuscles(block.days, nameOf)
    expect(Object.fromEntries(muscles.map((m) => [m.muscle, m.sets]))).toEqual({
      chest: 12,
      back: 18,
      'delt-front': 10.5,
      'delt-side': 9,
      'delt-rear': 9,
      quadriceps: 18,
      hamstrings: 19.5,
      biceps: 12,
      triceps: 12,
      forearms: 19.5,
      abs: 10.5,
      glutes: 24,
      calves: 6,
    })
    const notes = volumeNotes(muscles).map((n) => (n.kind === 'uneven' ? [n.kind, n.more.muscle, n.less.muscle] : [n.kind, ...n.muscles.map((m) => m.muscle)]))
    expect(notes).toEqual([
      ['below', 'delt-side', 'delt-rear', 'calves'],
      ['above', 'glutes'],
      ['uneven', 'back', 'chest'],
    ])
  })
})

describe('the 4-day template with repeated days', () => {
  const s = plansAfter([{ type: 'createPlan', planId: P, blockId: B, name: 'Casa', split: 'ul', layout: 'repeated', today: TODAY }], NO_PLANS)
  const [block] = s.plans[0].blocks
  const [upperA, lowerA, upperB, lowerB] = block.days.map((d) => d.exercises.map((p) => [p.exerciseId, p.role, p.sets, p.reps]))

  it('keeps the four day names, with B repeating the Exercises, roles, sets and reps of A', () => {
    expect(block.days.map((d) => d.name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B'])
    expect(upperB).toEqual(upperA)
    expect(lowerB).toEqual(lowerA)
    expect(upperA?.length).toBeGreaterThan(0)
  })

  it('makes one Exercise Run of each Exercise shared by both days', () => {
    const runIds = block.runs.map((r) => r.exerciseId)
    expect(new Set(runIds).size).toBe(runIds.length)
    expect(runIds.length).toBe((upperA?.length ?? 0) + (lowerA?.length ?? 0))
  })

  it('changes nothing for the 3-day split', () => {
    const three = (layout: 'varied' | 'repeated') => plansAfter([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ulf', layout, today: TODAY }], NO_PLANS).plans[0].blocks[0].days
    expect(three('repeated')).toEqual(three('varied'))
  })
})
