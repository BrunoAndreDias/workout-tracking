import { addDays } from './dates.ts'
import type { ExerciseId, IsoDate, WorkoutSessionId } from './types.ts'
import { aimedAt, isDone, resolvedRir } from './workouts.ts'
import type { DoneSet, RirTarget, SessionExercise, WorkoutSession } from './workouts.ts'

interface DoneExercise {
  readonly sets: DoneSet[]
  readonly aimed: RirTarget | null
}

function doneIn(session: WorkoutSession, exerciseId: ExerciseId): DoneExercise | null {
  const exercise = session.exercises.find((e) => e.exerciseId === exerciseId)
  if (!exercise) return null
  const done = exercise.sets.filter(isDone)
  const sets = exercise.rir === undefined ? done : done.map((set) => ({ ...set, rir: resolvedRir(set, exercise) }))
  return sets.length === 0 ? null : { sets, aimed: exercise.target ? aimedAt(exercise.target) : null }
}

const hasDone = (exercise: SessionExercise): boolean => exercise.sets.some(isDone)

type LatestTwo = readonly [WorkoutSession | null, WorkoutSession | null]

const NONE: LatestTwo = [null, null]

function withSession([last, before]: LatestTwo, session: WorkoutSession): LatestTwo {
  if (before !== null && session.date < before.date) return [last, before]
  return last === null || session.date >= last.date ? [session, last] : [last, session]
}

interface Latest {
  readonly done: LatestTwo
  readonly logged: LatestTwo
}

export function latestSessions(sessions: readonly WorkoutSession[], date: IsoDate, wanted: (id: ExerciseId) => boolean): ReadonlyMap<ExerciseId, Latest> {
  const latest = new Map<ExerciseId, Latest>()
  for (const session of sessions) {
    if (session.date > date) continue
    for (const exercise of session.exercises) {
      if (!wanted(exercise.exerciseId)) continue
      const done = hasDone(exercise)
      if (!done && exercise.pain === undefined) continue
      const was = latest.get(exercise.exerciseId) ?? { done: NONE, logged: NONE }
      latest.set(exercise.exerciseId, { done: done ? withSession(was.done, session) : was.done, logged: withSession(was.logged, session) })
    }
  }
  return latest
}

const latestOf = (sessions: readonly WorkoutSession[], exerciseId: ExerciseId, date: IsoDate): Latest | undefined => latestSessions(sessions, date, (id) => id === exerciseId).get(exerciseId)

export function lastDoneSets(sessions: readonly WorkoutSession[], exerciseId: ExerciseId, date: IsoDate): DoneExercise | null {
  const last = latestOf(sessions, exerciseId, date)?.done[0] ?? null
  return last && doneIn(last, exerciseId)
}

interface PainLogged {
  readonly sessionId: WorkoutSessionId
  readonly pain: number | null
  readonly lowerLoad: boolean
}

function painIn(session: WorkoutSession | null, exerciseId: ExerciseId): PainLogged | null {
  const exercise = session?.exercises.find((e) => e.exerciseId === exerciseId)
  return session && exercise ? { sessionId: session.id, pain: exercise.pain ?? null, lowerLoad: exercise.lowerLoad === true } : null
}

interface Logged {
  readonly done: readonly [DoneExercise | null, DoneExercise | null]
  readonly pain: readonly [PainLogged | null, PainLogged | null]
}

export function loggedOf(latest: Latest | undefined, exerciseId: ExerciseId): Logged {
  const { done: [last, before], logged } = latest ?? { done: NONE, logged: NONE }
  return { done: [last && doneIn(last, exerciseId), before && doneIn(before, exerciseId)], pain: [painIn(logged[0], exerciseId), painIn(logged[1], exerciseId)] }
}

export const lastLogged = (sessions: readonly WorkoutSession[], exerciseId: ExerciseId, date: IsoDate): Logged => loggedOf(latestOf(sessions, exerciseId, date), exerciseId)

export const sessionsOn = (sessions: readonly WorkoutSession[], date: IsoDate): WorkoutSession[] => sessions.filter((s) => s.date === date)

export const AFTER_EFFECT_DAYS = 3

export function recentSessions(sessions: readonly WorkoutSession[], date: IsoDate): WorkoutSession[] {
  const from = addDays(date, -AFTER_EFFECT_DAYS)
  return sessions.filter((s) => s.date >= from && s.date < date).sort((a, b) => b.date.localeCompare(a.date))
}
