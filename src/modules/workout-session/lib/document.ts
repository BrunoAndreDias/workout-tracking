import { isRating } from '../../../domain/rating.ts'
import { parseIsoDate } from '../../../domain/dates.ts'
import { atTime, MIDDAY, parseOptionalNote, parseTimedNote } from '../../../domain/notes.ts'
import type { TimedNote } from '../../../domain/notes.ts'
import { isExerciseId, isWorkoutDayId, isWorkoutSessionId } from '../../../domain/ids.ts'
import { isRecord } from '../../../domain/records.ts'
import { acceptedVersion, latestVersion } from '../../../domain/schemaVersions.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { parseList } from '../../../domain/workoutStorage.ts'
import type { AfterEffect, Superset, WorkoutSession } from '../../../domain/workouts.ts'
import { checkSessions } from './check.ts'
import type { StoredCardio, StoredExercise, StoredPlanned, StoredSession, StoredSet, StoredTarget } from './check.ts'
import { readOf, refusedBy, STORED_RULES } from '../../../domain/storedRead.ts'
import type { StoredRead } from '../../../domain/storedRead.ts'

const SESSION_VERSIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const

const NOTE_SINCE = 2

const DONE_SET_SINCE = 3

const TARGET_SINCE = 3

const REASON_SINCE = 5

const CARDIO_SINCE = 6

const PLANNED_SINCE = 7

const DAY_NAME_SINCE = 7

const RIR_SINCE = 8

const PAIN_SINCE = 9

const SUPERSETS_SINCE = 10

export const WORKOUT_SESSIONS_SCHEMA_VERSION = latestVersion(SESSION_VERSIONS)

const isOptionalExerciseId = (v: unknown): v is ExerciseId | null => v === null || isExerciseId(v)

const isNumber = (v: unknown): v is number => typeof v === 'number'

const isOptionalNumber = (v: unknown): v is number | null => v === null || isNumber(v)

function parseSet(raw: unknown, legacy: boolean): StoredSet | null {
  if (!isRecord(raw) || !isOptionalNumber(raw.reps) || !isOptionalNumber(raw.kg)) return null
  if (legacy) return { done: raw.reps !== null, kg: raw.kg, reps: raw.reps, rir: null }
  if (!isOptionalNumber(raw.rir) || typeof raw.done !== 'boolean') return null
  return { done: raw.done, kg: raw.kg, reps: raw.reps, rir: raw.rir }
}

function parseTarget(raw: unknown): StoredTarget | null {
  if (!isRecord(raw) || !isOptionalNumber(raw.kg) || !isNumber(raw.reps) || !isNumber(raw.rir)) return null
  if (raw.rirMax !== undefined && !isNumber(raw.rirMax)) return null
  return { kg: raw.kg, reps: raw.reps, rir: raw.rir, ...(raw.rirMax !== undefined && { rirMax: raw.rirMax }), ...(raw.light !== undefined && { light: raw.light }) }
}

function parsePlanned(raw: unknown): StoredPlanned | null {
  if (!isRecord(raw) || typeof raw.role !== 'string' || !isNumber(raw.sets) || !isRecord(raw.reps)) return null
  const { min, max } = raw.reps
  if (!isNumber(min) || !isNumber(max)) return null
  return { role: raw.role, sets: raw.sets, reps: { min, max } }
}

function parseSessionExercise(raw: unknown, version: (typeof SESSION_VERSIONS)[number]): StoredExercise | null {
  if (!isRecord(raw) || !isExerciseId(raw.exerciseId)) return null
  const sets = parseList(raw.sets, (r) => parseSet(r, version < DONE_SET_SINCE))
  const note = parseOptionalNote(raw.note)
  const target = raw.target === undefined || version < TARGET_SINCE ? undefined : parseTarget(raw.target)
  const reason = version >= REASON_SINCE && raw.reason !== '' ? raw.reason : undefined
  const planned = raw.planned === undefined || version < PLANNED_SINCE ? undefined : parsePlanned(raw.planned)
  const rir = version < RIR_SINCE ? undefined : raw.rir
  const pain = version < PAIN_SINCE ? undefined : raw.pain
  const lowerLoad = version < PAIN_SINCE ? undefined : raw.lowerLoad
  if (!sets || note === null || target === null || planned === null || (rir !== undefined && !isNumber(rir)) || (pain !== undefined && !isNumber(pain))) return null
  return {
    exerciseId: raw.exerciseId,
    sets,
    ...(target && { target }),
    ...(reason !== undefined && { reason }),
    ...(planned && { planned }),
    ...(note && { note }),
    ...(rir !== undefined && { rir }),
    ...(pain !== undefined && { pain }),
    ...(lowerLoad !== undefined && { lowerLoad }),
  }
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

function parseSessionCardio(raw: unknown): StoredCardio | null | undefined {
  if (raw === undefined) return undefined
  if (!isRecord(raw) || !isNumber(raw.at) || !isOptionalNumber(raw.minutes) || typeof raw.done !== 'boolean') return null
  return { done: raw.done, minutes: raw.minutes, at: raw.at }
}

function parseSuperset(raw: unknown): Superset | null {
  return parseList(raw, (member) => (isRecord(member) && isExerciseId(member.exerciseId) && isNumber(member.offset) ? { exerciseId: member.exerciseId, offset: member.offset } : null))
}

function parseSupersets(raw: unknown): readonly Superset[] | null | undefined {
  return raw === undefined ? undefined : parseList(raw, parseSuperset)
}

function parseSession(raw: unknown, version: (typeof SESSION_VERSIONS)[number]): StoredSession | null {
  if (!isRecord(raw) || !isWorkoutSessionId(raw.id) || typeof raw.date !== 'string') return null
  const date = parseIsoDate(raw.date)
  const { workoutDayId } = raw
  if (!date || (workoutDayId !== null && !isWorkoutDayId(workoutDayId))) return null
  if (raw.feel !== undefined && !isRating(raw.feel)) return null
  const note = version >= NOTE_SINCE ? parseOptionalNote(raw.note) : typeof raw.notes === 'string' ? legacyNote(raw.notes, date) : null
  const exercises = parseList(raw.exercises, (r) => parseSessionExercise(r, version))
  if (!exercises || note === null) return null
  const after = raw.after === undefined ? [] : parseList(raw.after, parseAfterEffect)
  const cardio = version >= CARDIO_SINCE ? parseSessionCardio(raw.cardio) : undefined
  const dayName = version >= DAY_NAME_SINCE ? raw.dayName : undefined
  const supersets = version >= SUPERSETS_SINCE ? parseSupersets(raw.supersets) : undefined
  if (!after || cardio === null || supersets === null || (dayName !== undefined && typeof dayName !== 'string')) return null
  return {
    id: raw.id,
    date,
    workoutDayId,
    ...(dayName !== undefined && { dayName }),
    exercises,
    ...(cardio && { cardio }),
    ...(supersets && { supersets }),
    ...(note && { note }),
    ...(raw.feel !== undefined && { feel: raw.feel }),
    ...(after.length > 0 && { after }),
  }
}

export function readWorkoutSessions(raw: unknown): StoredRead<WorkoutSession[]> {
  if (!isRecord(raw)) return refusedBy(STORED_RULES.notDocument)
  const version = acceptedVersion(raw, SESSION_VERSIONS)
  if (version === undefined) return refusedBy(STORED_RULES.unknownVersion)
  const sessions = parseList(raw.sessions, (r) => parseSession(r, version))
  if (!sessions) return refusedBy(STORED_RULES.shape)
  const checked = checkSessions(sessions)
  return checked.kind === 'checked' ? readOf(checked.sessions) : checked
}

export const sessionsToDoc = (sessions: readonly WorkoutSession[]): { readonly sessions: readonly WorkoutSession[] } => ({ sessions })
