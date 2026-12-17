import { daysBetween } from '../../../domain/dates.ts'
import { blocksOf, daysOf } from '../../../domain/splits.ts'
import type { IsoDate, WorkoutDayId } from '../../../domain/types.ts'
import { isDone } from '../../../domain/workouts.ts'
import type { WorkoutBlock, WorkoutDay, WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'

export interface DayAge {
  readonly day: WorkoutDay
  readonly since: number | null
}

export function dayAges(plan: WorkoutPlan, block: WorkoutBlock, sessions: readonly WorkoutSession[], date: IsoDate): DayAge[] {
  const places = new Map<WorkoutDayId, number>()
  for (const b of blocksOf(plan)) daysOf(b).forEach((d, i) => places.set(d.id, i))
  const lastDone = new Map<number, IsoDate>()
  for (const s of sessions) {
    const place = s.workoutDayId === null ? undefined : places.get(s.workoutDayId)
    if (place === undefined || s.date > date || !s.exercises.some((e) => e.sets.some(isDone))) continue
    const last = lastDone.get(place)
    if (last === undefined || s.date > last) lastDone.set(place, s.date)
  }
  return daysOf(block).map((day, place) => {
    const last = lastDone.get(place)
    return { day, since: last === undefined ? null : daysBetween(last, date) }
  })
}

export function selectedDay(ages: readonly DayAge[]): WorkoutDay {
  let chosen = ages[0]
  for (const age of ages) if (chosen.since !== null && (age.since === null || age.since > chosen.since)) chosen = age
  return chosen.day
}
