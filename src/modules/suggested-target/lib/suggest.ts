import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { lastDoneSets } from '../../../domain/sessions.ts'
import type { RepRange, RirTarget, WorkoutSession } from '../../../domain/workouts.ts'
import { progress } from './progression.ts'
import { withLight } from './rir.ts'

export function suggest(history: readonly WorkoutSession[], exerciseId: ExerciseId, date: IsoDate, next: RirTarget, range: RepRange) {
  const last = lastDoneSets(history, exerciseId, date)
  return last && progress({ sets: last.sets, previous: last.aimed ?? withLight(next, false), next, range })
}
