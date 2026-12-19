import type { IsoDate, WorkoutSessionId, ExerciseId } from '../../../domain/types.ts'
import { knownNames } from '../../../domain/workouts.ts'
import type { Role, SessionExercise, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { originOf, plannedOf } from '../../workout-session/keptPlan.ts'
import type { SessionChange } from '../../workout-session/sessionChange.ts'
import { startingRole } from '../../workout-plan/startingRole.ts'
import { canTickSet } from '../../workout-session/setTick.ts'
import { roundTickIn } from '../../workout-session/sessionSuperset.ts'
import type { RestLengths } from '../../settings/settings.ts'

type SetDone = Extract<SessionChange, { type: 'setSetDone' }>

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
  readonly automatic: boolean
  readonly readOnly: boolean
  readonly running: Rest | null
  readonly now: number
}

function roleOf(session: WorkoutSession, exercise: SessionExercise, workouts: WorkoutState): Role {
  return plannedOf(originOf(session, workouts.plans), exercise)?.role ?? startingRole(knownNames(workouts.exercises)(exercise.exerciseId))
}

const isRestOf = (rest: Rest | null, change: SetDone): boolean =>
  rest !== null && rest.sessionId === change.sessionId && rest.exerciseId === change.exerciseId && rest.setIndex === change.index

const pendingSets = (session: WorkoutSession): number => session.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0)

export type RestAfter = { readonly kind: 'start'; readonly rest: Rest } | { readonly kind: 'cancel' } | { readonly kind: 'keep' }

const KEEP: RestAfter = { kind: 'keep' }

export function restAfter(change: SessionChange, context: RestContext): RestAfter {
  if (change.type !== 'setSetDone') return KEEP
  if (!change.done) return isRestOf(context.running, change) ? { kind: 'cancel' } : KEEP
  const session = context.workouts.sessions.find((s) => s.id === change.sessionId)
  const exercise = session?.exercises.find((e) => e.exerciseId === change.exerciseId)
  const set = exercise?.sets[change.index]
  if (!session || !exercise || !set || set.done || !canTickSet(set)) return KEEP
  if (!context.automatic || context.readOnly || session.date < context.today || pendingSets(session) === 1) return KEEP
  const tick = roundTickIn(session, change.exerciseId)
  if (tick.kind === 'inside') return KEEP
  const resting = session.exercises.filter((e) => (tick.kind === 'ends' ? tick.ticked.includes(e.exerciseId) : e === exercise))
  const ms = Math.max(...resting.map((e) => context.lengths[roleOf(session, e, context.workouts)])) * 1000
  const rest = { sessionId: session.id, exerciseId: change.exerciseId, setIndex: change.index, startedAt: context.now, endsAt: context.now + ms, total: ms }
  return { kind: 'start', rest }
}

export function restInWorkouts(rest: Rest, workouts: WorkoutState): Rest | null {
  const session = workouts.sessions.find((s) => s.id === rest.sessionId)
  return session?.exercises.some((e) => e.exerciseId === rest.exerciseId) ? rest : null
}
