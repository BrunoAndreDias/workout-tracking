import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { lastLogged } from '../../../domain/sessions.ts'
import { isPainful } from '../../../domain/workouts.ts'
import type { RepRange, RirTarget, WorkoutSession } from '../../../domain/workouts.ts'
import { progress } from './progression.ts'
import { withLight } from './rir.ts'

export function suggest(history: readonly WorkoutSession[], exerciseId: ExerciseId, date: IsoDate, next: RirTarget, range: RepRange) {
  const { done: [last, before], pain: [latest] } = lastLogged(history, exerciseId, date)
  if (!last) return null
  const normal = withLight(next, false)
  const logged = (done: typeof last) => ({ sets: done.sets, aimed: done.aimed ?? normal })
  const pain = latest && isPainful(latest.pain) ? { score: latest.pain, lowerLoad: latest.lowerLoad } : null
  return progress({ last: logged(last), before: before ? logged(before) : null, next, range, pain })
}
