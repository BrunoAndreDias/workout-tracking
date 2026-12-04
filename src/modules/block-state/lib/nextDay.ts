import { blocksOf, daysOf } from '../../../domain/splits.ts'
import type { IsoDate, WorkoutDayId } from '../../../domain/types.ts'
import type { WorkoutBlock, WorkoutDay, WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'

export function nextDay(plan: WorkoutPlan, block: WorkoutBlock, sessions: readonly WorkoutSession[], date: IsoDate): WorkoutDay {
  const days = daysOf(block)
  const places = new Map<WorkoutDayId, number>()
  for (const b of blocksOf(plan)) daysOf(b).forEach((d, i) => places.set(d.id, i))
  let place = -1
  let placeDate: IsoDate | null = null
  for (const s of sessions) {
    const i = s.workoutDayId === null ? undefined : places.get(s.workoutDayId)
    if (i === undefined || s.date > date || (placeDate !== null && s.date < placeDate)) continue
    place = i
    placeDate = s.date
  }
  return days[(place + 1) % days.length]
}
