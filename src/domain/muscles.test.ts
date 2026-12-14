import { describe, expect, it } from 'vitest'
import { catalogById } from './exerciseCatalog.ts'
import { blockMuscles, dayMuscleSets, doneMuscleSets, setShares } from './muscles.ts'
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

describe('what one set counts for', () => {
  const shares = (name: string) => setShares(name)?.map((s) => [s.muscle, s.sets])

  it('counts a set in full for its primary muscle and half for each other group it works', () => {
    expect(shares('Flat Barbell Bench Press')).toEqual([['chest', 1], ['delt-front', 0.5], ['triceps', 0.5]])
    expect(shares('Seated Cable Rows')).toEqual([['back', 1], ['delt-rear', 0.5], ['biceps', 0.5], ['forearms', 0.5]])
  })

  it('counts a target outside the primary muscle as half, so a squat gives the glutes half a set', () => {
    expect(shares('Barbell Squats')).toEqual([['quadriceps', 1], ['glutes', 0.5]])
  })

  it('splits the shoulders into front, side and rear delts, in full only for the head the Exercise targets', () => {
    expect(shares('Seated Overhead Dumbbell Press')).toEqual([['chest', 0.5], ['delt-front', 1], ['delt-side', 0.5], ['triceps', 0.5]])
    expect(shares('Dumbbell Lateral Raises')).toEqual([['back', 0.5], ['delt-side', 1]])
    expect(shares('Dumbbell Rear Delt Flyes')).toEqual([['back', 0.5], ['delt-rear', 1]])
    expect(shares('Arnold Press')).toEqual([['chest', 0.5], ['delt-front', 1], ['delt-side', 1], ['triceps', 0.5]])
  })

  it('counts a group once, at its larger share, when the Exercise targets one part of it and works another', () => {
    expect(shares('Incline Barbell Bench Press')).toEqual([['chest', 1], ['delt-front', 0.5], ['triceps', 0.5]])
    expect(shares('Barbell Upright Rows')).toEqual([['back', 0.5], ['delt-front', 0.5], ['delt-side', 1], ['biceps', 0.5]])
  })

  it('leaves out the lower back, so a hinge adds nothing to the back', () => {
    expect(shares('Barbell Romanian Deadlifts')).toEqual([['hamstrings', 1], ['forearms', 0.5], ['glutes', 1]])
  })

  it('has no share for an Exercise of the user’s own', () => {
    expect(setShares('Supino')).toBe(null)
  })
})

describe('muscle groups of a Training Block', () => {
  it('the 3-day template trains each group a week by its sets, on the days that train it', () => {
    const { block, exercises } = ulf()
    const rows = blockMuscles(block.days, namer(exercises)).muscles.map((m) => [m.muscle, m.sets, m.days.join(' · ')])
    expect(rows).toEqual([
      ['chest', 9, 'Upper · Full body'],
      ['back', 13.5, 'Upper · Full body'],
      ['delt-front', 9, 'Upper · Full body'],
      ['delt-side', 6, 'Upper · Full body'],
      ['delt-rear', 6, 'Upper · Full body'],
      ['quadriceps', 12, 'Lower · Full body'],
      ['hamstrings', 9, 'Lower · Full body'],
      ['biceps', 12, 'Upper · Full body'],
      ['triceps', 12, 'Upper · Full body'],
      ['forearms', 13.5, 'Upper · Lower · Full body'],
      ['abs', 9, 'Upper · Lower · Full body'],
      ['glutes', 10.5, 'Lower · Full body'],
      ['calves', 7.5, 'Lower · Full body'],
    ])
  })

  const daySets = (day: WorkoutDay, exercises: readonly Exercise[]) => dayMuscleSets(day, namer(exercises)).map((m) => [m.muscle, m.sets])

  it('Upper trains each delt head, and the arms from its presses and pulls as well as its curls and press-downs', () => {
    const { block, exercises } = ulf()
    expect(daySets(block.days[0], exercises)).toEqual([
      ['chest', 4.5],
      ['back', 7.5],
      ['delt-front', 4.5],
      ['delt-side', 4.5],
      ['delt-rear', 3],
      ['biceps', 6],
      ['triceps', 6],
      ['forearms', 4.5],
      ['abs', 4.5],
    ])
  })

  it('Lower trains quadriceps 9, hamstrings 6, forearms 3, abs 3, glutes 6 and calves 4.5 sets', () => {
    const { block, exercises } = ulf()
    expect(daySets(block.days[1], exercises)).toEqual([['quadriceps', 9], ['hamstrings', 6], ['forearms', 3], ['abs', 3], ['glutes', 6], ['calves', 4.5]])
  })

  it('Full body trains every group', () => {
    const { block, exercises } = ulf()
    expect(daySets(block.days[2], exercises)).toEqual([
      ['chest', 4.5],
      ['back', 6],
      ['delt-front', 4.5],
      ['delt-side', 1.5],
      ['delt-rear', 3],
      ['quadriceps', 3],
      ['hamstrings', 3],
      ['biceps', 6],
      ['triceps', 6],
      ['forearms', 6],
      ['abs', 1.5],
      ['glutes', 4.5],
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

  it('counts only done sets, each in full for every primary muscle and half for the other groups it works', () => {
    const { muscles, ungrouped } = doneMuscleSets([session(['bench', [done, done, done, pending]], ['rdl', [done, done]])], namer(exercises))
    expect([...muscles].filter(([, n]) => n > 0)).toEqual([['chest', 3], ['delt-front', 1.5], ['hamstrings', 2], ['triceps', 1.5], ['forearms', 1], ['glutes', 2]])
    expect(ungrouped).toEqual([])
  })

  it('adds up over sessions, the user’s own Exercises apart, and leaves out an Exercise with no done set', () => {
    const { muscles, ungrouped } = doneMuscleSets(
      [session(['bench', [done, done]], ['mine', [done]]), session(['bench', [done]], ['rdl', [pending]], ['mine', [done, pending]])],
      namer(exercises),
    )
    expect([...muscles].filter(([, n]) => n > 0)).toEqual([['chest', 3], ['delt-front', 1.5], ['triceps', 1.5]])
    expect(ungrouped).toEqual([{ name: 'Supino', sets: 2 }])
    expect(doneMuscleSets([session(['mine', [pending]])], namer(exercises)).ungrouped).toEqual([])
  })

  it('a done Cardio trains no group and adds no set', () => {
    const lifted = session(['bench', [done, done]])
    const withCardio: WorkoutSession = { ...lifted, cardio: { done: true, minutes: 45, at: 1 } }
    const cardioOnly: WorkoutSession = { ...session(), cardio: { done: true, minutes: 60, at: 0 } }
    expect([...doneMuscleSets([withCardio, cardioOnly], namer(exercises)).muscles].filter(([, n]) => n > 0)).toEqual([['chest', 2], ['delt-front', 1], ['triceps', 1]])
    expect(doneMuscleSets([cardioOnly], namer(exercises)).ungrouped).toEqual([])
  })
})
