import { MAX_TYPED } from '../../../domain/numbers.ts'
import { isRole } from '../../../domain/splits.ts'
import { afterEffectFits, afterEffectKey, isCardioPlace, isKg, isLoggedCardioMinutes, isPain, isPainful, isRepRange, isReps, isRir, isSetCount } from '../../../domain/workouts.ts'
import type { LoggedSet, PlannedAtStart, RepRange, SessionCardio, SessionExercise, SetTarget, WorkoutSession } from '../../../domain/workouts.ts'
import { STORED_RULES } from '../../../domain/storedRead.ts'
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

export interface StoredPlanned {
  readonly role: string
  readonly sets: number
  readonly reps: RepRange
}

export interface StoredExercise extends Omit<SessionExercise, 'sets' | 'target' | 'reason' | 'planned' | 'lowerLoad'> {
  readonly sets: readonly StoredSet[]
  readonly target?: StoredTarget
  readonly reason?: unknown
  readonly planned?: StoredPlanned
  readonly lowerLoad?: unknown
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

const isMark = (mark: unknown): mark is true | undefined => mark === undefined || mark === true

const isLowerLoadMark = ({ lowerLoad, pain }: StoredExercise): boolean => lowerLoad === undefined || (lowerLoad === true && isPainful(pain))

const isReason = (reason: unknown): reason is string | undefined => reason === undefined || typeof reason === 'string'

const isPlannedAtStart = (planned: StoredPlanned | undefined): planned is PlannedAtStart | undefined =>
  planned === undefined || (isRole(planned.role) && isSetCount(planned.sets) && isRepRange(planned.reps))

const isSessionExercise = (exercise: StoredExercise): exercise is SessionExercise =>
  exercise.sets.every(isLoggedSet) && isMark(exercise.target?.light) && isReason(exercise.reason) && isPlannedAtStart(exercise.planned) && isMark(exercise.lowerLoad)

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
  const { target, reason, planned, rir, pain } = exercise
  if (rir !== undefined && !isRir(rir)) return SESSION_RULES.rir
  if (pain !== undefined && !isPain(pain)) return SESSION_RULES.pain
  if (!isLowerLoadMark(exercise)) return SESSION_RULES.lowerLoad
  if (target !== undefined && !isTarget(target)) return SESSION_RULES.target
  if (!isMark(target?.light)) return SESSION_RULES.targetLight
  if (!isReason(reason)) return SESSION_RULES.reason
  return isPlannedAtStart(planned) ? null : SESSION_RULES.planned
}

const isOffset = (offset: number): boolean => Number.isInteger(offset) && Math.abs(offset) <= MAX_TYPED

function isSupersets({ supersets, exercises }: StoredSession): boolean {
  const members = (supersets ?? []).flat()
  return (
    (supersets ?? []).every((s) => s.length >= 2) &&
    members.every((m) => isOffset(m.offset) && exercises.some((e) => e.exerciseId === m.exerciseId)) &&
    isUnique(members.map((m) => m.exerciseId))
  )
}

const keepsPlan = ({ dayName, exercises }: StoredSession): boolean => dayName !== undefined || exercises.some((e) => e.planned !== undefined)

export function brokenSessionRule(session: StoredSession): SessionRule | null {
  const { exercises, after = [], cardio, dayName } = session
  if (dayName !== undefined && dayName.trim() === '') return SESSION_RULES.dayName
  if (session.workoutDayId === null && keepsPlan(session)) return SESSION_RULES.keptPlan
  if (!isUnique(exercises.map((e) => e.exerciseId))) return SESSION_RULES.onceInSession
  if (!isSupersets(session)) return SESSION_RULES.supersetShape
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

type SessionsChecked =
  | { readonly kind: 'checked'; readonly sessions: WorkoutSession[] }
  | { readonly kind: 'refused'; readonly rule: SessionRule | typeof STORED_RULES.shape }

export function checkSessions(sessions: StoredSession[]): SessionsChecked {
  const rule = brokenSessionsRule(sessions)
  if (rule !== null) return { kind: 'refused', rule }
  return sessions.every(isWorkoutSession) ? { kind: 'checked', sessions } : { kind: 'refused', rule: STORED_RULES.shape }
}
