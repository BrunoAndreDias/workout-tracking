import { marksDate } from '../../../domain/calendar.ts'
import { addDays, mondayOf } from '../../../domain/dates.ts'
import { sessionsOn } from '../../../domain/sessions.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { isDone } from '../../../domain/workouts.ts'
import type { SetTarget, WorkoutBlock, WorkoutPlan, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { blockState } from '../../block-state/index.ts'

export interface NextOnHome {
  readonly exerciseId: ExerciseId
  readonly target: SetTarget | null
}

type TodayOnHome =
  | { readonly kind: 'inProgress'; readonly session: WorkoutSession; readonly done: number; readonly total: number; readonly next: NextOnHome | null }
  | { readonly kind: 'start' }

export interface WeekDate {
  readonly date: IsoDate
  readonly sessions: readonly WorkoutSession[]
}

interface ActivePlanOnHome {
  readonly plan: WorkoutPlan
  readonly block: WorkoutBlock
  readonly week: number | null
}

interface HomeFigures {
  readonly today: TodayOnHome
  readonly week: readonly WeekDate[]
  readonly sessionsThisWeek: number
  readonly activePlan: ActivePlanOnHome | null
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

function weekOf(sessions: readonly WorkoutSession[], today: IsoDate): WeekDate[] {
  const monday = mondayOf(today)
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i)
    return { date, sessions: sessionsOn(sessions, date).filter(marksDate) }
  })
}

function activePlanOn(plans: readonly WorkoutPlan[], activePlanId: WorkoutState['activePlanId'], sessions: readonly WorkoutSession[], today: IsoDate): ActivePlanOnHome | null {
  const plan = plans.find((p) => p.id === activePlanId)
  if (!plan) return null
  const { block, position } = blockState(plan, sessions, today)
  return { plan, block, week: position.kind === 'inBlock' ? position.week : null }
}

export function homeFigures({ plans, activePlanId, sessions }: WorkoutState, today: IsoDate): HomeFigures {
  const week = weekOf(sessions, today)
  return {
    today: todayOnHome(sessions, today),
    week,
    sessionsThisWeek: week.reduce((n, d) => n + d.sessions.length, 0),
    activePlan: activePlanOn(plans, activePlanId, sessions, today),
  }
}
