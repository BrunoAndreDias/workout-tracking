import type { Progression } from '../../domain/progression.ts'
import type { ExerciseId, IsoDate } from '../../domain/types.ts'
import type { SetTarget, WorkoutDay, WorkoutSession } from '../../domain/workouts.ts'
import { saveReason } from './reason.ts'
import { fixedRoleRir, roleRir } from './lib/rir.ts'
import { suggest } from './lib/suggest.ts'

interface ExerciseSuggestion {
  readonly exerciseId: ExerciseId
  readonly target: SetTarget
  readonly reason: string
}

export function startSuggestions(sessions: readonly WorkoutSession[], day: WorkoutDay, lightFor: (exerciseId: ExerciseId) => boolean, date: IsoDate, progression: Progression): ExerciseSuggestion[] {
  return day.exercises.flatMap((p) => {
    const rir = roleRir(p.role, lightFor(p.exerciseId), progression.rir)
    const s = suggest(sessions, p.exerciseId, date, rir, fixedRoleRir(p.role, false), p.reps, progression.bands)
    if (!s) return []
    const target: SetTarget = { kg: s.kg, reps: s.reps, rir: rir.min, ...(rir.max > rir.min && { rirMax: rir.max }), ...(rir.light && { light: true as const }) }
    return [{ exerciseId: p.exerciseId, target, reason: saveReason(s) }]
  })
}
