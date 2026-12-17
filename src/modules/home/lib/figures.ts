import { mondayOf } from '../../../domain/dates.ts'
import { sessionsOn } from '../../../domain/sessions.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { isDone } from '../../../domain/workouts.ts'
import type { SetTarget, WorkoutPlan, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'

export interface NextOnHome {
  readonly exerciseId: ExerciseId
  readonly target: SetTarget | null
}

type TodayOnHome =
  | { readonly kind: 'inProgress'; readonly session: WorkoutSession; readonly done: number; readonly total: number; readonly next: NextOnHome | null }
  | { readonly kind: 'start' }

interface HomeFigures {
  readonly today: TodayOnHome
  readonly sessionsThisWeek: number
  readonly activePlan: WorkoutPlan | null
}

const sets = (session: WorkoutSession) => session.exercises.flatMap((e) => e.sets)

function isUnfinished(session: WorkoutSession): boolean {
  const all = sets(session)
  if (all.some((set) => !set.done)) return true
  return !all.some(isDone) && session.cardio?.done !== true
}

function todayOnHome(sessions: readonly WorkoutSession[], today: IsoDate): TodayOnHome {
  const session = sessionsOn(sessions, today).find(isUnfinished)
  if (!session) return { kind: 'start' }
  const pending = session.exercises.find((e) => e.sets.some((set) => !set.done))
  return {
    kind: 'inProgress',
    session,
    done: sets(session).filter(isDone).length,
    total: sets(session).length,
    next: pending ? { exerciseId: pending.exerciseId, target: pending.target ?? null } : null,
  }
}

export function homeFigures({ plans, activePlanId, sessions }: WorkoutState, today: IsoDate): HomeFigures {
  const monday = mondayOf(today)
  return {
    today: todayOnHome(sessions, today),
    sessionsThisWeek: sessions.filter((s) => s.date >= monday && s.date <= today).length,
    activePlan: plans.find((p) => p.id === activePlanId) ?? null,
  }
}
