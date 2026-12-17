import { lastDoneSets, lastTwoPain } from '../../../domain/sessions.ts'
import { daysOf } from '../../../domain/splits.ts'
import type { IsoDate } from '../../../domain/types.ts'
import { isPainful } from '../../../domain/workouts.ts'
import type { WorkoutBlock, WorkoutSession } from '../../../domain/workouts.ts'
import type { PainState } from './state.ts'

export function painStates(block: WorkoutBlock, sessions: readonly WorkoutSession[], date: IsoDate): PainState[] {
  const days = daysOf(block)
  const planned = [...new Set(days.flatMap((d) => d.exercises.map((p) => p.exerciseId)))]
  return planned.flatMap((exerciseId): PainState[] => {
    const [last, before] = lastTwoPain(sessions, exerciseId, date)
    if (!last || !isPainful(last.pain)) return []
    if (!isPainful(before?.pain) || last.lowerLoad) return [{ exerciseId, pain: last.pain, review: null }]
    const load = lastDoneSets(sessions, exerciseId, date)?.sets.at(-1)?.kg ?? null
    const dayIds = days.flatMap((d) => (d.exercises.some((p) => p.exerciseId === exerciseId) ? [d.id] : []))
    return [{ exerciseId, pain: last.pain, review: { dayIds, sessionId: last.sessionId, canLower: load !== null && load > 0 } }]
  })
}
