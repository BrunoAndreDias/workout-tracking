import { mondayOf } from '../../../domain/dates.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { isDone } from '../../../domain/workouts.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'

export interface TrainingWeeks {
  readonly since: (from: IsoDate) => number
  readonly firstDone: (exerciseId: ExerciseId) => IsoDate | null
}

export function trainingWeeks(sessions: readonly WorkoutSession[], date: IsoDate): TrainingWeeks {
  const current = mondayOf(date)
  const weeks = new Set<IsoDate>()
  const first = new Map<ExerciseId, IsoDate>()
  for (const s of sessions) {
    const done = s.exercises.filter((e) => e.sets.some(isDone))
    const week = mondayOf(s.date)
    if (done.length > 0 && week < current) weeks.add(week)
    for (const e of done) {
      const known = first.get(e.exerciseId)
      if (known === undefined || s.date < known) first.set(e.exerciseId, s.date)
    }
  }
  const trainedWeeks = [...weeks]
  return {
    since: (from) => trainedWeeks.filter((w) => w >= from).length,
    firstDone: (exerciseId) => first.get(exerciseId) ?? null,
  }
}
