import { isRating } from '../../../domain/rating.ts'
import { parseIsoDate } from '../../../domain/dates.ts'
import { atTime, MIDDAY, parseOptionalNote, parseTimedNote } from '../../../domain/notes.ts'
import type { TimedNote } from '../../../domain/notes.ts'
import { isExerciseId, isWorkoutDayId, isWorkoutSessionId } from '../../../domain/ids.ts'
import { isRecord } from '../../../domain/records.ts'
import { acceptedVersion, latestVersion } from '../../../domain/schemaVersions.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { parseList, parseUniqueList } from '../../../domain/workoutStorage.ts'
import { afterEffectFits, afterEffectKey, isCardioPlace, isKg, isLoggedCardioMinutes, isReps, isRir } from '../../../domain/workouts.ts'
import type { AfterEffect, LoggedSet, SessionCardio, SessionExercise, SetTarget, WorkoutSession } from '../../../domain/workouts.ts'

const SESSION_VERSIONS = [1, 2, 3, 4, 5, 6] as const

export const WORKOUT_SESSIONS_SCHEMA_VERSION = latestVersion(SESSION_VERSIONS)

const isOptionalExerciseId = (v: unknown): v is ExerciseId | null => v === null || isExerciseId(v)

function parseSet(raw: unknown, legacy: boolean): LoggedSet | null {
  if (!isRecord(raw) || (raw.reps !== null && !isReps(raw.reps)) || (raw.kg !== null && !isKg(raw.kg))) return null
  if (legacy) return raw.reps === null ? { done: false, kg: raw.kg, reps: null, rir: null } : { done: true, kg: raw.kg, reps: raw.reps, rir: null }
  if (raw.rir !== null && !isRir(raw.rir)) return null
  if (raw.done === true && raw.reps !== null) return { done: true, kg: raw.kg, reps: raw.reps, rir: raw.rir }
  return raw.done === false ? { done: false, kg: raw.kg, reps: raw.reps, rir: raw.rir } : null
}

function parseTarget(raw: unknown): SetTarget | null {
  if (!isRecord(raw) || (raw.kg !== null && !isKg(raw.kg)) || !isReps(raw.reps) || !isRir(raw.rir)) return null
  if (raw.rirMax !== undefined && (!isRir(raw.rirMax) || raw.rirMax <= raw.rir)) return null
  if (raw.light !== undefined && raw.light !== true) return null
  return { kg: raw.kg, reps: raw.reps, rir: raw.rir, ...(raw.rirMax !== undefined && { rirMax: raw.rirMax }), ...(raw.light && { light: true }) }
}

function parseReason(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined
  if (typeof raw !== 'string') return null
  return raw === '' ? undefined : raw
}

function parseSessionExercise(raw: unknown, version: (typeof SESSION_VERSIONS)[number]): SessionExercise | null {
  if (!isRecord(raw) || !isExerciseId(raw.exerciseId)) return null
  const sets = parseList(raw.sets, (r) => parseSet(r, version < 3))
  const note = parseOptionalNote(raw.note)
  const target = raw.target === undefined || version < 3 ? undefined : parseTarget(raw.target)
  const reason = version > 4 ? parseReason(raw.reason) : undefined
  if (!sets || note === null || target === null || reason === null) return null
  return { exerciseId: raw.exerciseId, sets, ...(target && { target }), ...(reason && { reason }), ...(note && { note }) }
}

function legacyNote(notes: string, date: IsoDate): TimedNote | undefined {
  if (notes.trim() === '') return undefined
  const at = atTime(date, MIDDAY)
  return { text: notes, createdAt: at, updatedAt: at }
}

function parseAfterEffect(raw: unknown, session: { date: IsoDate; exercises: readonly SessionExercise[] }): AfterEffect | null {
  if (!isRecord(raw) || typeof raw.date !== 'string') return null
  const date = parseIsoDate(raw.date)
  const note = parseTimedNote(raw.note)
  if (!date || !note || !isOptionalExerciseId(raw.exerciseId) || !afterEffectFits(session, date, raw.exerciseId)) return null
  return { date, exerciseId: raw.exerciseId, note }
}

function parseSessionCardio(raw: unknown, rows: number): SessionCardio | null | undefined {
  if (raw === undefined) return undefined
  if (!isRecord(raw) || !isCardioPlace(raw.at, rows) || (raw.minutes !== null && !isLoggedCardioMinutes(raw.minutes))) return null
  if (raw.done === true && raw.minutes !== null) return { done: true, minutes: raw.minutes, at: raw.at }
  return raw.done === false ? { done: false, minutes: raw.minutes, at: raw.at } : null
}

function parseSession(raw: unknown, version: (typeof SESSION_VERSIONS)[number]): WorkoutSession | null {
  if (!isRecord(raw) || !isWorkoutSessionId(raw.id) || typeof raw.date !== 'string') return null
  const date = parseIsoDate(raw.date)
  const { workoutDayId } = raw
  if (!date || (workoutDayId !== null && !isWorkoutDayId(workoutDayId))) return null
  if (raw.feel !== undefined && !isRating(raw.feel)) return null
  const note = version > 1 ? parseOptionalNote(raw.note) : typeof raw.notes === 'string' ? legacyNote(raw.notes, date) : null
  const exercises = parseUniqueList(raw.exercises, (r) => parseSessionExercise(r, version), (e) => e.exerciseId)
  if (!exercises || note === null) return null
  const after = raw.after === undefined ? [] : parseUniqueList(raw.after, (r) => parseAfterEffect(r, { date, exercises }), afterEffectKey)
  const cardio = version > 5 ? parseSessionCardio(raw.cardio, exercises.length) : undefined
  if (!after || cardio === null) return null
  return {
    id: raw.id,
    date,
    workoutDayId,
    exercises,
    ...(cardio && { cardio }),
    ...(note && { note }),
    ...(raw.feel !== undefined && { feel: raw.feel }),
    ...(after.length > 0 && { after }),
  }
}

export function parseWorkoutSessions(raw: unknown): WorkoutSession[] | null {
  if (!isRecord(raw)) return null
  const version = acceptedVersion(raw, SESSION_VERSIONS)
  if (version === undefined) return null
  return parseUniqueList(raw.sessions, (r) => parseSession(r, version), (s) => s.id)
}

export const sessionsToDoc = (sessions: readonly WorkoutSession[]): { readonly sessions: readonly WorkoutSession[] } => ({ sessions })
