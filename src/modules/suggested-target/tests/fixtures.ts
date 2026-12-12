import { block, cycle, date, ids, planned, SUPINO } from '../../../domain/workoutFixtures.ts'
import { emptyWorkouts } from '../../../domain/workouts.ts'
import type { PlannedExercise, WorkoutDay, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { startSuggestions } from '../startSuggestions.ts'

const DAY_ID = ids.day('d')

const dayOf = (exercises: PlannedExercise[]): WorkoutDay => ({ id: DAY_ID, name: 'Dia', exercises })

const stateOf = (day: WorkoutDay, sessions: WorkoutSession[], light = false): WorkoutState => {
  const days: [WorkoutDay, WorkoutDay, WorkoutDay] = [
    day,
    { id: ids.day('d2'), name: 'Dia 2', exercises: [] },
    { id: ids.day('d3'), name: 'Dia 3', exercises: [] },
  ]
  const plan = cycle(null, [{ ...block('b', 8, days), light }], 'b')
  return { ...emptyWorkouts(), plans: [plan], activePlanId: plan.id, sessions }
}

export const startAt = (on: string, exercises: PlannedExercise[], sessions: WorkoutSession[], light = false) => {
  const day = dayOf(exercises)
  return startSuggestions(stateOf(day, sessions, light), day, date(on))
}

export const startFor = (role: PlannedExercise['role'], range: PlannedExercise['reps'], sessions: WorkoutSession[], on = '2026-10-06') => {
  const found = startAt(on, [planned(SUPINO, role, 3, range)], sessions).find((s) => s.exerciseId === SUPINO)
  return found && { kg: found.target.kg, reps: found.target.reps }
}
