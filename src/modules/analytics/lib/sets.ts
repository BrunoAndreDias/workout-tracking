import { mondayOf } from '../../../domain/dates.ts'
import { setShares } from '../../../domain/muscles.ts'
import { estimatedOneRepMax } from '../../../domain/oneRepMax.ts'
import { countedCardioMinutes } from '../../../domain/sessionCardio.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { aimedAt, isDone, loggedCounts, resolvedRir } from '../../../domain/workouts.ts'
import type { WorkoutPlanState, WorkoutSession } from '../../../domain/workouts.ts'
import { dayNameOf, originOf, plannedOf } from '../../workout-session/keptPlan.ts'
import type { MuscleRow, PainRow, SessionRow, SetRow } from './rows.ts'

interface LoggedRows {
  readonly sets: SetRow[]
  readonly muscles: MuscleRow[]
  readonly pains: PainRow[]
  readonly sessions: SessionRow[]
}

export function loggedRows(sessions: readonly WorkoutSession[], plans: WorkoutPlanState, nameOf: (id: ExerciseId) => string): LoggedRows {
  const out: LoggedRows = { sets: [], muscles: [], pains: [], sessions: [] }
  for (const s of sessions) {
    const week = mondayOf(s.date)
    const origin = originOf(s, plans.plans)
    const dayName = dayNameOf(origin)
    const doneSets = loggedCounts(s).sets
    const cardioMinutes = countedCardioMinutes(s)
    if (doneSets > 0 || cardioMinutes > 0) out.sessions.push({ sessionId: s.id, date: s.date, week, day: dayName, doneSets, cardioMinutes })
    for (const e of s.exercises) {
      const exercise = nameOf(e.exerciseId)
      const shares = setShares(exercise)
      const role = plannedOf(origin, e)?.role ?? null
      const rirTarget = e.target ? aimedAt(e.target) : null
      if (e.pain !== undefined) out.pains.push({ sessionId: s.id, date: s.date, week, exerciseId: e.exerciseId, exercise, pain: e.pain })
      for (const set of e.sets.filter(isDone)) {
        const rir = resolvedRir(set, e)
        const oneRepMax = set.kg === null ? null : estimatedOneRepMax(set.kg, set.reps + (rir ?? 0))
        out.sets.push({ sessionId: s.id, date: s.date, week, exerciseId: e.exerciseId, exercise, catalog: shares !== null, day: dayName, role, kg: set.kg, reps: set.reps, rir, rirTarget, oneRepMax })
        for (const { muscle, sets } of shares ?? []) out.muscles.push({ sessionId: s.id, date: s.date, week, exerciseId: e.exerciseId, muscle, sets })
      }
    }
  }
  return out
}
