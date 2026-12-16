import { mondayOf } from '../../../domain/dates.ts'
import { sessionsOn } from '../../../domain/sessions.ts'
import type { IsoDate } from '../../../domain/types.ts'
import type { WorkoutDay, WorkoutPlan, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { blockState } from '../../block-state/index.ts'
import type { BlockState } from '../../block-state/index.ts'

export type LightWeekOnHome = { readonly kind: 'during' } | { readonly kind: 'before'; readonly week: number; readonly weeks: number } | null

export type TodayOnHome = { readonly kind: 'logged' } | { readonly kind: 'next'; readonly day: WorkoutDay; readonly lightWeek: LightWeekOnHome } | { readonly kind: 'none' }

interface HomeFigures {
  readonly today: TodayOnHome
  readonly sessionsThisWeek: number
  readonly lastSession: WorkoutSession | null
  readonly activePlan: WorkoutPlan | null
}

function lightWeekOf({ light, nextLight, position, block }: BlockState): LightWeekOnHome {
  if (light) return { kind: 'during' }
  return nextLight && position.kind === 'inBlock' ? { kind: 'before', week: position.week, weeks: block.weeks } : null
}

function todayOnHome(activePlan: WorkoutPlan | null, sessions: readonly WorkoutSession[], today: IsoDate): TodayOnHome {
  if (sessionsOn(sessions, today).length > 0) return { kind: 'logged' }
  if (!activePlan) return { kind: 'none' }
  const now = blockState(activePlan, sessions, today)
  return { kind: 'next', day: now.nextDay, lightWeek: lightWeekOf(now) }
}

function latestUpTo(sessions: readonly WorkoutSession[], today: IsoDate): WorkoutSession | null {
  let latest: WorkoutSession | null = null
  for (const session of sessions) if (session.date <= today && (latest === null || session.date >= latest.date)) latest = session
  return latest
}

export function homeFigures({ plans, activePlanId, sessions }: WorkoutState, today: IsoDate): HomeFigures {
  const activePlan = plans.find((p) => p.id === activePlanId) ?? null
  const monday = mondayOf(today)
  return {
    today: todayOnHome(activePlan, sessions, today),
    sessionsThisWeek: sessions.filter((s) => s.date >= monday && s.date <= today).length,
    lastSession: latestUpTo(sessions, today),
    activePlan,
  }
}
