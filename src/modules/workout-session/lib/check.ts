import { afterEffectFits, afterEffectKey, isCardioPlace, isKg, isLoggedCardioMinutes, isReps, isRir } from '../../../domain/workouts.ts'
import type { LoggedSet, SessionCardio, SessionExercise, SetTarget, WorkoutSession } from '../../../domain/workouts.ts'
import { SESSION_RULES } from './rules.ts'
import type { SessionRule } from './rules.ts'

export interface StoredSet {
  readonly done: boolean
  readonly kg: number | null
  readonly reps: number | null
  readonly rir: number | null
}

export interface StoredTarget extends Omit<SetTarget, 'light'> {
  readonly light?: unknown
}

export interface StoredExercise extends Omit<SessionExercise, 'sets' | 'target' | 'reason'> {
  readonly sets: readonly StoredSet[]
  readonly target?: StoredTarget
  readonly reason?: unknown
}

export interface StoredCardio {
  readonly done: boolean
  readonly minutes: number | null
  readonly at: number
}

export interface StoredSession extends Omit<WorkoutSession, 'exercises' | 'cardio'> {
  readonly exercises: readonly StoredExercise[]
  readonly cardio?: StoredCardio
}

const isUnique = (keys: readonly string[]) => new Set(keys).size === keys.length

const isLoggedSet = (set: StoredSet): set is LoggedSet => !set.done || set.reps !== null

const isLightMark = (light: unknown): light is true | undefined => light === undefined || light === true

const isReason = (reason: unknown): reason is string | undefined => reason === undefined || typeof reason === 'string'

const isSessionExercise = (exercise: StoredExercise): exercise is SessionExercise =>
  exercise.sets.every(isLoggedSet) && isLightMark(exercise.target?.light) && isReason(exercise.reason)

const isSessionCardio = (cardio: StoredCardio): cardio is SessionCardio => !cardio.done || cardio.minutes !== null

const isWorkoutSession = (session: StoredSession): session is WorkoutSession =>
  session.exercises.every(isSessionExercise) && (session.cardio === undefined || isSessionCardio(session.cardio))

const isTarget = ({ kg, reps, rir, rirMax }: StoredTarget): boolean =>
  (kg === null || isKg(kg)) && isReps(reps) && isRir(rir) && (rirMax === undefined || (isRir(rirMax) && rirMax > rir))

function setRule(set: StoredSet): SessionRule | null {
  const { kg, reps, rir } = set
  if (kg !== null && !isKg(kg)) return SESSION_RULES.kg
  if (reps !== null && !isReps(reps)) return SESSION_RULES.reps
  if (rir !== null && !isRir(rir)) return SESSION_RULES.rir
  return isLoggedSet(set) ? null : SESSION_RULES.doneSet
}

function exerciseRule(exercise: StoredExercise): SessionRule | null {
  for (const set of exercise.sets) {
    const broken = setRule(set)
    if (broken) return broken
  }
  const { target, reason } = exercise
  if (target !== undefined && !isTarget(target)) return SESSION_RULES.target
  if (!isLightMark(target?.light)) return SESSION_RULES.targetLight
  return isReason(reason) ? null : SESSION_RULES.reason
}

export function brokenSessionRule(session: StoredSession): SessionRule | null {
  const { exercises, after = [], cardio } = session
  if (!isUnique(exercises.map((e) => e.exerciseId))) return SESSION_RULES.onceInSession
  for (const exercise of exercises) {
    const broken = exerciseRule(exercise)
    if (broken) return broken
  }
  if (!after.every((a) => afterEffectFits(session, a.date, a.exerciseId))) return SESSION_RULES.afterEffectFits
  if (!isUnique(after.map(afterEffectKey))) return SESSION_RULES.oneAfterEffect
  if (!cardio) return null
  if (!isCardioPlace(cardio.at, exercises.length)) return SESSION_RULES.cardioPlace
  if (cardio.minutes !== null && !isLoggedCardioMinutes(cardio.minutes)) return SESSION_RULES.cardioMinutes
  return isSessionCardio(cardio) ? null : SESSION_RULES.cardioDone
}

export function brokenSessionsRule(sessions: readonly StoredSession[]): SessionRule | null {
  if (!isUnique(sessions.map((s) => s.id))) return SESSION_RULES.sessionIds
  for (const session of sessions) {
    const broken = brokenSessionRule(session)
    if (broken) return broken
  }
  return null
}

type SessionsChecked = { readonly kind: 'checked'; readonly sessions: WorkoutSession[] } | { readonly kind: 'refused'; readonly rule: SessionRule }

export function checkSessions(sessions: StoredSession[]): SessionsChecked {
  const rule = brokenSessionsRule(sessions)
  if (rule !== null) return { kind: 'refused', rule }
  return sessions.every(isWorkoutSession) ? { kind: 'checked', sessions } : { kind: 'refused', rule: SESSION_RULES.storedShape }
}
