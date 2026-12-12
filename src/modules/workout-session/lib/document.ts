import { isRating } from '../../../domain/rating.ts'
import { parseIsoDate } from '../../../domain/dates.ts'
import { atTime, MIDDAY, parseOptionalNote, parseTimedNote } from '../../../domain/notes.ts'
import type { TimedNote } from '../../../domain/notes.ts'
import { isExerciseId, isWorkoutDayId, isWorkoutSessionId } from '../../../domain/ids.ts'
import { isRecord } from '../../../domain/records.ts'
import { acceptedVersion, latestVersion } from '../../../domain/schemaVersions.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { parseList } from '../../../domain/workoutStorage.ts'
import type { AfterEffect, LoggedSet, SessionCardio, SessionExercise, SetTarget, WorkoutSession } from '../../../domain/workouts.ts'
import { brokenSessionsRule } from './check.ts'
import { SESSION_RULES } from './rules.ts'
import type { SessionRule } from './rules.ts'

const SESSION_VERSIONS = [1, 2, 3, 4, 5, 6] as const

export const WORKOUT_SESSIONS_SCHEMA_VERSION = latestVersion(SESSION_VERSIONS)

type SessionsRead = { readonly kind: 'read'; readonly sessions: WorkoutSession[] } | { readonly kind: 'refused'; readonly rule: SessionRule }

const isOptionalExerciseId = (v: unknown): v is ExerciseId | null => v === null || isExerciseId(v)

const isNumber = (v: unknown): v is number => typeof v === 'number'

const isOptionalNumber = (v: unknown): v is number | null => v === null || isNumber(v)

function parseSet(raw: unknown, legacy: boolean): LoggedSet | null {
  if (!isRecord(raw) || !isOptionalNumber(raw.reps) || !isOptionalNumber(raw.kg)) return null
  if (legacy) return raw.reps === null ? { done: false, kg: raw.kg, reps: null, rir: null } : { done: true, kg: raw.kg, reps: raw.reps, rir: null }
  if (!isOptionalNumber(raw.rir)) return null
  if (raw.done === true && raw.reps !== null) return { done: true, kg: raw.kg, reps: raw.reps, rir: raw.rir }
  return raw.done === false ? { done: false, kg: raw.kg, reps: raw.reps, rir: raw.rir } : null
}

function parseTarget(raw: unknown): SetTarget | null {
  if (!isRecord(raw) || !isOptionalNumber(raw.kg) || !isNumber(raw.reps) || !isNumber(raw.rir)) return null
  if (raw.rirMax !== undefined && !isNumber(raw.rirMax)) return null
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

function parseAfterEffect(raw: unknown): AfterEffect | null {
  if (!isRecord(raw) || typeof raw.date !== 'string') return null
  const date = parseIsoDate(raw.date)
  const note = parseTimedNote(raw.note)
  if (!date || !note || !isOptionalExerciseId(raw.exerciseId)) return null
  return { date, exerciseId: raw.exerciseId, note }
}

function parseSessionCardio(raw: unknown): SessionCardio | null | undefined {
  if (raw === undefined) return undefined
  if (!isRecord(raw) || !isNumber(raw.at) || !isOptionalNumber(raw.minutes)) return null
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
  const exercises = parseList(raw.exercises, (r) => parseSessionExercise(r, version))
  if (!exercises || note === null) return null
  const after = raw.after === undefined ? [] : parseList(raw.after, parseAfterEffect)
  const cardio = version > 5 ? parseSessionCardio(raw.cardio) : undefined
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

function shapedSessions(raw: unknown): WorkoutSession[] | null {
  if (!isRecord(raw)) return null
  const version = acceptedVersion(raw, SESSION_VERSIONS)
  if (version === undefined) return null
  return parseList(raw.sessions, (r) => parseSession(r, version))
}

export function readWorkoutSessions(raw: unknown): SessionsRead {
  const sessions = shapedSessions(raw)
  if (!sessions) return { kind: 'refused', rule: SESSION_RULES.storedShape }
  const rule = brokenSessionsRule(sessions)
  return rule === null ? { kind: 'read', sessions } : { kind: 'refused', rule }
}

export function parseWorkoutSessions(raw: unknown): WorkoutSession[] | null {
  const read = readWorkoutSessions(raw)
  return read.kind === 'read' ? read.sessions : null
}

export const sessionsToDoc = (sessions: readonly WorkoutSession[]): { readonly sessions: readonly WorkoutSession[] } => ({ sessions })
