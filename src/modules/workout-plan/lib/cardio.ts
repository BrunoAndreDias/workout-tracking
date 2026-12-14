import { withCardio } from '../../../domain/cardioRows.ts'
import type { WorkoutDay } from '../../../domain/workouts.ts'

const DEFAULT_CARDIO_MINUTES = 30

export const addCardio = (day: WorkoutDay): WorkoutDay => (day.cardio ? day : withCardio(day, { minutes: DEFAULT_CARDIO_MINUTES, at: day.exercises.length }))

export const setCardioMinutes =
  (minutes: number) =>
  (day: WorkoutDay): WorkoutDay =>
    day.cardio && day.cardio.minutes !== minutes ? withCardio(day, { ...day.cardio, minutes }) : day

export const removeCardio = (day: WorkoutDay): WorkoutDay => (day.cardio ? withCardio(day, null) : day)
