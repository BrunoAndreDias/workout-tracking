import { withIdsMapped } from '../../../domain/ids.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'
import { brokenSessionsRule } from './check.ts'
import type { SessionRule } from './rules.ts'

type SessionsMerged = { readonly kind: 'accepted'; readonly sessions: readonly WorkoutSession[] } | { readonly kind: 'refused'; readonly rule: SessionRule }

function mapSessionExercises(session: WorkoutSession, mapId: (id: ExerciseId) => ExerciseId): WorkoutSession {
  const exercises = withIdsMapped(session.exercises, mapId)
  const supersets = session.supersets?.map((s) => s.map((m) => ({ ...m, exerciseId: mapId(m.exerciseId) })))
  const mapped = { ...session, exercises, ...(supersets && { supersets }) }
  if (!session.after) return mapped
  return { ...mapped, after: session.after.map((a) => ({ ...a, exerciseId: a.exerciseId && mapId(a.exerciseId) })) }
}

export function mergeSessions(current: readonly WorkoutSession[], incoming: readonly WorkoutSession[], mapId: (id: ExerciseId) => ExerciseId): SessionsMerged {
  const sessionIds = new Set(current.map((s) => s.id))
  const added = incoming.filter((s) => !sessionIds.has(s.id)).map((s) => mapSessionExercises(s, mapId))
  const sessions = [...current, ...added]
  const rule = brokenSessionsRule(sessions)
  return rule === null ? { kind: 'accepted', sessions } : { kind: 'refused', rule }
}
