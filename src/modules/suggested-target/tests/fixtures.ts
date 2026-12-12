import { date, ids, planned, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { PlannedExercise, WorkoutSession } from '../../../domain/workouts.ts'
import { startSuggestions } from '../startSuggestions.ts'

export const startAt = (on: string, exercises: PlannedExercise[], sessions: WorkoutSession[], light = false) =>
  startSuggestions(sessions, { id: ids.day('d'), name: 'Dia', exercises }, light, date(on))

export const startFor = (role: PlannedExercise['role'], range: PlannedExercise['reps'], sessions: WorkoutSession[], on = '2026-10-06') => {
  const found = startAt(on, [planned(SUPINO, role, 3, range)], sessions).find((s) => s.exerciseId === SUPINO)
  return found && { kg: found.target.kg, reps: found.target.reps }
}
