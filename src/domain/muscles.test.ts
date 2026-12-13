import { describe, expect, it } from 'vitest'
import { catalogById } from './exerciseCatalog.ts'
import { blockMuscles, dayMuscleSets, doneMuscleSets } from './muscles.ts'
import { ROLE_REPS, SPLITS } from './splits.ts'
import type { ExerciseId } from './types.ts'
import type { Exercise, LoggedSet, WorkoutDay, WorkoutSession } from './workouts.ts'
import { date, ids, planned } from './workoutFixtures.ts'

const ulf = () => {
  const slots = SPLITS.ulf.days.flatMap((d) => d.slots)
  const days = SPLITS.ulf.days.map((spec, i): WorkoutDay => ({ id: ids.day(`d${i + 1}`), name: spec.name, exercises: spec.slots.map((slot) => planned(ids.exercise(`x-${slot.exercise}`), slot.role, 3, ROLE_REPS[slot.role])) }))
  const exercises: Exercise[] = slots.map((slot) => ({ id: ids.exercise(`x-${slot.exercise}`), name: catalogById(slot.exercise).name }))
  return { block: { days }, exercises }
}
const namer = (exercises: readonly Exercise[]) => (id: ExerciseId) => exercises.find((e) => e.id === id)?.name ?? '?'

describe('muscle groups of a Training Block', () => {
  it('the 3-day template trains each group a week by its sets, on the days that train it', () => {
    const { block, exercises } = ulf()
    const rows = blockMuscles(block.days, namer(exercises)).muscles.map((m) => [m.muscle, m.sets, m.days.join(' · ')])
    expect(rows).toEqual([
      ['chest', 6, 'Upper · Full body'],
      ['back', 12, 'Upper · Full body'],
      ['shoulders', 9, 'Upper · Full body'],
      ['quadriceps', 12, 'Lower · Full body'],
      ['hamstrings', 9, 'Lower · Full body'],
      ['biceps', 6, 'Upper · Full body'],
      ['triceps', 6, 'Upper · Full body'],
      ['forearms', 0, ''],
      ['abs', 6, 'Upper · Lower'],
      ['glutes', 6, 'Lower · Full body'],
      ['calves', 6, 'Lower · Full body'],
    ])
  })

  const daySets = (day: WorkoutDay, exercises: readonly Exercise[]) => dayMuscleSets(day, namer(exercises)).map((m) => [m.muscle, m.sets])

  it('Upper trains chest 3, back 6, shoulders 6, biceps 3, triceps 3 and abs 3 sets', () => {
    const { block, exercises } = ulf()
    expect(daySets(block.days[0], exercises)).toEqual([['chest', 3], ['back', 6], ['shoulders', 6], ['biceps', 3], ['triceps', 3], ['abs', 3]])
  })

  it('Lower trains quadriceps 9, hamstrings 6, abs 3, glutes 3 and calves 3 sets', () => {
    const { block, exercises } = ulf()
    expect(daySets(block.days[1], exercises)).toEqual([['quadriceps', 9], ['hamstrings', 6], ['abs', 3], ['glutes', 3], ['calves', 3]])
  })

  it('Full body trains nine groups, back twice over', () => {
    const { block, exercises } = ulf()
    expect(daySets(block.days[2], exercises)).toEqual([
      ['chest', 3],
      ['back', 6],
      ['shoulders', 3],
      ['quadriceps', 3],
      ['hamstrings', 3],
      ['biceps', 3],
      ['triceps', 3],
      ['glutes', 3],
      ['calves', 3],
    ])
  })

  it('a day with no Exercise trains no group', () => {
    const day: WorkoutDay = { id: ids.day('d'), name: 'Vazio', exercises: [] }
    expect(dayMuscleSets(day, namer([]))).toEqual([])
  })

  it('an Exercise of the user’s own has no group: its sets count apart', () => {
    const exercises = [{ id: ids.exercise('mine'), name: 'Supino' }]
    const day: WorkoutDay = { id: ids.day('d'), name: 'Push', exercises: [{ exerciseId: ids.exercise('mine'), role: 'main', sets: 4, reps: { min: 6, max: 8 } }] }
    const { muscles, ungrouped } = blockMuscles([day], namer(exercises))
    expect(ungrouped).toEqual([{ name: 'Supino', sets: 4 }])
    expect(muscles.every((m) => m.sets === 0 && m.days.length === 0)).toBe(true)
    expect(dayMuscleSets(day, namer(exercises))).toEqual([])
  })

  it('a planned Cardio leaves the day’s and the block’s sets as they were', () => {
    const { block, exercises } = ulf()
    const upper: WorkoutDay = { ...block.days[0], cardio: { minutes: 30, at: 0 } }
    expect(daySets(upper, exercises)).toEqual(daySets(block.days[0], exercises))
    const days = [upper, block.days[1], block.days[2]]
    expect(blockMuscles(days, namer(exercises))).toEqual(blockMuscles(block.days, namer(exercises)))
  })
})

describe('muscle groups of Workout Sessions', () => {
  const exercises = [
    { id: ids.exercise('bench'), name: 'Flat Barbell Bench Press' },
    { id: ids.exercise('rdl'), name: 'Barbell Romanian Deadlifts' },
    { id: ids.exercise('mine'), name: 'Supino' },
  ]
  const done: LoggedSet = { done: true, reps: 8, kg: 60, rir: null }
  const pending: LoggedSet = { done: false, reps: 8, kg: 60, rir: null }
  const session = (...lifts: [string, LoggedSet[]][]): WorkoutSession => ({
    id: ids.session('s'),
    date: date('2026-10-05'),
    workoutDayId: null,
    exercises: lifts.map(([id, sets]) => ({ exerciseId: ids.exercise(id), sets })),
  })

  it('counts only done sets, each in full for every primary muscle', () => {
    const { muscles, ungrouped } = doneMuscleSets([session(['bench', [done, done, done, pending]], ['rdl', [done, done]])], namer(exercises))
    expect([...muscles].filter(([, n]) => n > 0)).toEqual([['chest', 3], ['hamstrings', 2], ['glutes', 2]])
    expect(ungrouped).toEqual([])
  })

  it('adds up over sessions, the user’s own Exercises apart, and leaves out an Exercise with no done set', () => {
    const { muscles, ungrouped } = doneMuscleSets(
      [session(['bench', [done, done]], ['mine', [done]]), session(['bench', [done]], ['rdl', [pending]], ['mine', [done, pending]])],
      namer(exercises),
    )
    expect([...muscles].filter(([, n]) => n > 0)).toEqual([['chest', 3]])
    expect(ungrouped).toEqual([{ name: 'Supino', sets: 2 }])
    expect(doneMuscleSets([session(['mine', [pending]])], namer(exercises)).ungrouped).toEqual([])
  })

  it('a done Cardio trains no group and adds no set', () => {
    const lifted = session(['bench', [done, done]])
    const withCardio: WorkoutSession = { ...lifted, cardio: { done: true, minutes: 45, at: 1 } }
    const cardioOnly: WorkoutSession = { ...session(), cardio: { done: true, minutes: 60, at: 0 } }
    expect([...doneMuscleSets([withCardio, cardioOnly], namer(exercises)).muscles].filter(([, n]) => n > 0)).toEqual([['chest', 2]])
    expect(doneMuscleSets([cardioOnly], namer(exercises)).ungrouped).toEqual([])
  })
})
