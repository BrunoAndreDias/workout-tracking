import type { ExerciseId } from './types.ts'
import type { PlannedCardio, PlannedExercise, WorkoutDay } from './workouts.ts'

const DEFAULT_CARDIO_MINUTES = 30

type DayRow = { readonly kind: 'exercise'; readonly planned: PlannedExercise } | { readonly kind: 'cardio'; readonly cardio: PlannedCardio }

export function dayRows(day: WorkoutDay): DayRow[] {
  const rows = day.exercises.map((planned): DayRow => ({ kind: 'exercise', planned }))
  if (day.cardio) rows.splice(day.cardio.at, 0, { kind: 'cardio', cardio: day.cardio })
  return rows
}

function withCardio(day: WorkoutDay, cardio: PlannedCardio | null): WorkoutDay {
  const { cardio: _old, ...rest } = day
  return cardio === null ? rest : { ...rest, cardio }
}

export const addCardio = (day: WorkoutDay): WorkoutDay => (day.cardio ? day : withCardio(day, { minutes: DEFAULT_CARDIO_MINUTES, at: day.exercises.length }))

export const setCardioMinutes =
  (minutes: number) =>
  (day: WorkoutDay): WorkoutDay =>
    day.cardio ? withCardio(day, { ...day.cardio, minutes }) : day

export const removeCardio = (day: WorkoutDay): WorkoutDay => (day.cardio ? withCardio(day, null) : day)

export function withoutExercise(day: WorkoutDay, exerciseId: ExerciseId): WorkoutDay {
  const index = day.exercises.findIndex((p) => p.exerciseId === exerciseId)
  if (index === -1) return day
  const exercises = day.exercises.filter((_, i) => i !== index)
  const { cardio } = day
  return cardio && index < cardio.at ? { ...day, exercises, cardio: { ...cardio, at: cardio.at - 1 } } : { ...day, exercises }
}
