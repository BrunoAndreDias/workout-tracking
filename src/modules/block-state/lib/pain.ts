import { steppedLoad } from '../../../domain/progression.ts'
import type { LoadBand } from '../../../domain/progression.ts'
import { latestSessions, loggedOf } from '../../../domain/sessions.ts'
import { daysOf } from '../../../domain/splits.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutDayId, WorkoutSessionId } from '../../../domain/types.ts'
import { isPainful } from '../../../domain/workouts.ts'
import type { WorkoutBlock, WorkoutSession } from '../../../domain/workouts.ts'

interface PainReview {
  readonly blockId: WorkoutBlockId
  readonly dayIds: readonly WorkoutDayId[]
  readonly sessionId: WorkoutSessionId
  readonly canLower: boolean
}

export interface PainState {
  readonly exerciseId: ExerciseId
  readonly pain: number
  readonly review: PainReview | null
}

export function painsIn(block: WorkoutBlock, sessions: readonly WorkoutSession[], today: IsoDate, bands: readonly LoadBand[]): PainState[] {
  const days = daysOf(block)
  const planned = new Set(days.flatMap((d) => d.exercises.map((p) => p.exerciseId)))
  const latest = latestSessions(sessions, today, (id) => planned.has(id))
  return [...planned].flatMap((exerciseId): PainState[] => {
    const { done: [lastDone], pain: [last, before] } = loggedOf(latest.get(exerciseId), exerciseId)
    if (!last || !isPainful(last.pain)) return []
    if (!isPainful(before?.pain) || last.lowerLoad) return [{ exerciseId, pain: last.pain, review: null }]
    const load = lastDone?.sets.at(-1)?.kg ?? null
    const dayIds = days.flatMap((d) => (d.exercises.some((p) => p.exerciseId === exerciseId) ? [d.id] : []))
    return [{ exerciseId, pain: last.pain, review: { blockId: block.id, dayIds, sessionId: last.sessionId, canLower: load !== null && steppedLoad(load, -1, bands) !== null } }]
  })
}
