import { afterEffectFits, afterEffectKey, isCardioPlace, isKg, isLoggedCardioMinutes, isReps, isRir } from '../../../domain/workouts.ts'
import type { LoggedSet, SessionExercise, SetTarget, WorkoutSession } from '../../../domain/workouts.ts'
import { SESSION_RULES } from './rules.ts'
import type { SessionRule } from './rules.ts'

const isUnique = (keys: readonly string[]) => new Set(keys).size === keys.length

const isTarget = ({ kg, reps, rir, rirMax }: SetTarget): boolean =>
  (kg === null || isKg(kg)) && isReps(reps) && isRir(rir) && (rirMax === undefined || (isRir(rirMax) && rirMax > rir))

function setRule({ kg, reps, rir }: LoggedSet): SessionRule | null {
  if (kg !== null && !isKg(kg)) return SESSION_RULES.kg
  if (reps !== null && !isReps(reps)) return SESSION_RULES.reps
  return rir === null || isRir(rir) ? null : SESSION_RULES.rir
}

function exerciseRule(exercise: SessionExercise): SessionRule | null {
  for (const set of exercise.sets) {
    const broken = setRule(set)
    if (broken) return broken
  }
  return exercise.target === undefined || isTarget(exercise.target) ? null : SESSION_RULES.target
}

export function brokenSessionRule(session: WorkoutSession): SessionRule | null {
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
  return cardio.minutes === null || isLoggedCardioMinutes(cardio.minutes) ? null : SESSION_RULES.cardioMinutes
}

export function brokenSessionsRule(sessions: readonly WorkoutSession[]): SessionRule | null {
  if (!isUnique(sessions.map((s) => s.id))) return SESSION_RULES.sessionIds
  for (const session of sessions) {
    const broken = brokenSessionRule(session)
    if (broken) return broken
  }
  return null
}
