import type { IsoDate, WorkoutSessionId, ExerciseId } from '../../../domain/types.ts'
import { findDay, nameLookup } from '../../../domain/workouts.ts'
import type { Role, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import type { SessionChange } from '../../workout-session/sessionChange.ts'
import { startingRole } from '../../workout-plan/startingRole.ts'
import { canTickSet } from '../../workout-session/setTick.ts'

type SetDone = Extract<SessionChange, { type: 'setSetDone' }>

type RestLengths = { readonly [R in Role]: number }

export const DEFAULT_REST_LENGTHS: RestLengths = { main: 180, secondary: 120, isolation: 90, abs: 60 }

export interface Rest {
  readonly sessionId: WorkoutSessionId
  readonly exerciseId: ExerciseId
  readonly setIndex: number
  readonly startedAt: number
  readonly endsAt: number
  readonly total: number
}

export interface RestContext {
  readonly today: IsoDate
  readonly workouts: WorkoutState
  readonly lengths: RestLengths
  readonly readOnly: boolean
  readonly running: Rest | null
  readonly now: number
}

function roleOf(session: WorkoutSession, exerciseId: ExerciseId, workouts: WorkoutState): Role {
  const day = session.workoutDayId === null ? undefined : findDay(workouts.plans, session.workoutDayId)
  const planned = day?.exercises.find((p) => p.exerciseId === exerciseId)
  return planned?.role ?? startingRole(nameLookup(workouts.exercises)(exerciseId))
}

const isRestOf = (rest: Rest | null, change: SetDone): boolean =>
  rest !== null && rest.sessionId === change.sessionId && rest.exerciseId === change.exerciseId && rest.setIndex === change.index

const pendingSets = (session: WorkoutSession): number => session.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0)

export function restAfter(change: SessionChange, context: RestContext): Rest | 'cancel' | 'keep' {
  if (change.type !== 'setSetDone') return 'keep'
  if (!change.done) return isRestOf(context.running, change) ? 'cancel' : 'keep'
  const session = context.workouts.sessions.find((s) => s.id === change.sessionId)
  const set = session?.exercises.find((e) => e.exerciseId === change.exerciseId)?.sets[change.index]
  if (!session || !set || set.done || !canTickSet(set)) return 'keep'
  if (context.readOnly || session.date < context.today || pendingSets(session) === 1) return 'keep'
  const ms = context.lengths[roleOf(session, change.exerciseId, context.workouts)] * 1000
  return { sessionId: session.id, exerciseId: change.exerciseId, setIndex: change.index, startedAt: context.now, endsAt: context.now + ms, total: ms }
}
