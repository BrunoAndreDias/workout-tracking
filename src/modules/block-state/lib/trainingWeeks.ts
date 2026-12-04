import { mondayOf } from '../../../domain/dates.ts'
import type { IsoDate } from '../../../domain/types.ts'
import { isDone } from '../../../domain/workouts.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'

export interface TrainingWeeks {
  readonly since: (from: IsoDate) => number
}

export function trainingWeeks(sessions: readonly WorkoutSession[], date: IsoDate): TrainingWeeks {
  const current = mondayOf(date)
  const weeks = new Set<IsoDate>()
  for (const s of sessions) {
    const week = mondayOf(s.date)
    if (week < current && s.exercises.some((e) => e.sets.some(isDone))) weeks.add(week)
  }
  const trainedWeeks = [...weeks]
  return { since: (from) => trainedWeeks.filter((w) => w >= from).length }
}
