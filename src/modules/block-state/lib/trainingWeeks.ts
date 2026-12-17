import { mondayOf } from '../../../domain/dates.ts'
import type { IsoDate } from '../../../domain/types.ts'
import { isDone } from '../../../domain/workouts.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'

export interface TrainingWeeks {
  readonly since: (from: IsoDate) => number
  readonly firstOfLast: (count: number) => IsoDate
}

export function trainingWeeks(sessions: readonly WorkoutSession[], date: IsoDate): TrainingWeeks {
  const current = mondayOf(date)
  const weeks = new Set<IsoDate>()
  for (const s of sessions) {
    const week = mondayOf(s.date)
    if (week < current && s.exercises.some((e) => e.sets.some(isDone))) weeks.add(week)
  }
  const trainedWeeks = [...weeks].sort()
  return {
    since: (from) => trainedWeeks.filter((w) => w >= from).length,
    firstOfLast: (count) => (count <= 0 ? current : (trainedWeeks[trainedWeeks.length - count] ?? trainedWeeks[0] ?? current)),
  }
}
