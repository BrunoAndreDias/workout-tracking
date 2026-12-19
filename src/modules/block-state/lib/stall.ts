import { mondayOf } from '../../../domain/dates.ts'
import { estimatedOneRepMax } from '../../../domain/oneRepMax.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { isDone, resolvedRir } from '../../../domain/workouts.ts'
import type { Role, SessionExercise, WorkoutSession } from '../../../domain/workouts.ts'
import { keptOrFixedRir } from '../../suggested-target/rirInTarget.ts'

const STALL_WINDOW = 4

const LEAST_SCORED_WEEKS = STALL_WINDOW + 1

type Score = readonly [number, number]

const NO_SCORE: Score = [-Infinity, -Infinity]

const beats = (a: Score, b: Score): number => a[0] - b[0] || a[1] - b[1]

const better = (a: Score, b: Score): Score => (beats(b, a) > 0 ? b : a)

export interface WeekBest {
  readonly light: boolean
  readonly done: boolean
  readonly withoutLoad: boolean
  readonly oneRepMax: Score
  readonly bodyweight: Score
}

const EMPTY_WEEK: WeekBest = { light: false, done: false, withoutLoad: false, oneRepMax: NO_SCORE, bodyweight: NO_SCORE }

interface StallInput {
  readonly since: IsoDate
  readonly kept: IsoDate | undefined
}

type ExerciseWeeks = (exerciseId: ExerciseId) => ReadonlyMap<IsoDate, WeekBest>

function exerciseBest(exercise: SessionExercise, role: Role): WeekBest {
  const lowEnd = keptOrFixedRir(exercise.target, exercise.planned?.role ?? role)?.min ?? 0
  let { done, withoutLoad, oneRepMax, bodyweight } = EMPTY_WEEK
  for (const set of exercise.sets.filter(isDone)) {
    const repsAndRir = set.reps + (resolvedRir(set, exercise) ?? lowEnd)
    const kg = set.kg ?? 0
    done = true
    withoutLoad ||= kg === 0
    oneRepMax = better(oneRepMax, [estimatedOneRepMax(kg, repsAndRir), 0])
    bodyweight = better(bodyweight, [kg, repsAndRir])
  }
  return { light: exercise.target?.light === true, done, withoutLoad, oneRepMax, bodyweight }
}

const bests = new WeakMap<SessionExercise, Map<Role, WeekBest>>()

function cachedBest(exercise: SessionExercise, role: Role): WeekBest {
  const byRole = bests.get(exercise) ?? new Map<Role, WeekBest>()
  bests.set(exercise, byRole)
  const best = byRole.get(role) ?? exerciseBest(exercise, role)
  byRole.set(role, best)
  return best
}

const joined = (a: WeekBest, b: WeekBest): WeekBest => ({
  light: a.light || b.light,
  done: a.done || b.done,
  withoutLoad: a.withoutLoad || b.withoutLoad,
  oneRepMax: better(a.oneRepMax, b.oneRepMax),
  bodyweight: better(a.bodyweight, b.bodyweight),
})

export function exerciseWeeks(sessions: readonly WorkoutSession[], from: IsoDate, before: IsoDate, roleOf: (id: ExerciseId) => Role | undefined): ExerciseWeeks {
  const byExercise = new Map<ExerciseId, Map<IsoDate, WeekBest>>()
  for (const session of sessions) {
    if (session.date < from || session.date >= before) continue
    const week = mondayOf(session.date)
    for (const exercise of session.exercises) {
      const role = roleOf(exercise.exerciseId)
      if (role === undefined) continue
      const weeks = byExercise.get(exercise.exerciseId) ?? new Map<IsoDate, WeekBest>()
      byExercise.set(exercise.exerciseId, weeks)
      weeks.set(week, joined(weeks.get(week) ?? EMPTY_WEEK, cachedBest(exercise, role)))
    }
  }
  const none = new Map<IsoDate, WeekBest>()
  return (id) => byExercise.get(id) ?? none
}

export function stalledFor(weeks: ReadonlyMap<IsoDate, WeekBest>, run: StallInput): number | null {
  const from = mondayOf(run.since)
  const counted = [...weeks].filter(([week, w]) => week >= from && !w.light && w.done).sort(([a], [b]) => a.localeCompare(b))
  if (counted.length < LEAST_SCORED_WEEKS) return null
  if (run.kept !== undefined) {
    const kept = mondayOf(run.kept)
    if (counted.filter(([week]) => week >= kept).length < STALL_WINDOW) return null
  }
  const bodyweight = counted.some(([, w]) => w.withoutLoad)
  const scores = counted.map(([, w]) => (bodyweight ? w.bodyweight : w.oneRepMax))
  const best = scores.slice(0, -STALL_WINDOW).reduce(better)
  if (scores.slice(-STALL_WINDOW).some((s) => beats(s, best) > 0)) return null
  return scores.length - 1 - scores.findIndex((s) => beats(s, best) === 0)
}
