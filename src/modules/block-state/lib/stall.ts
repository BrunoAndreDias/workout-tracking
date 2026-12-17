import { mondayOf } from '../../../domain/dates.ts'
import { estimatedOneRepMax } from '../../../domain/oneRepMax.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { isDone, resolvedRir } from '../../../domain/workouts.ts'
import type { DoneSet, Role, SessionExercise, WorkoutSession } from '../../../domain/workouts.ts'
import { aimedRir } from '../../suggested-target/rirInTarget.ts'

const STALL_WINDOW = 4

const LEAST_SCORED_WEEKS = STALL_WINDOW + 1

interface ScoredSet {
  readonly kg: number | null
  readonly reps: number
}

interface WeekSets {
  readonly light: boolean
  readonly sets: ScoredSet[]
}

type Score = readonly [number, number]

const beats = (a: Score, b: Score): number => a[0] - b[0] || a[1] - b[1]

interface StallInput {
  readonly since: IsoDate
  readonly kept: IsoDate | undefined
  readonly role: Role
}

type ExerciseWeeks = (exerciseId: ExerciseId) => ReadonlyMap<IsoDate, WeekSets>

function scoredSets(exercise: SessionExercise, role: Role): ScoredSet[] {
  const atStart = exercise.planned?.role ?? role
  const lowEnd = aimedRir(exercise.target, atStart, false)?.min ?? 0
  return exercise.sets.filter(isDone).map((set: DoneSet) => ({ kg: set.kg, reps: set.reps + (resolvedRir(set, exercise) ?? lowEnd) }))
}

export function exerciseWeeks(sessions: readonly WorkoutSession[], before: IsoDate, roleOf: (id: ExerciseId) => Role | undefined): ExerciseWeeks {
  const byExercise = new Map<ExerciseId, Map<IsoDate, WeekSets>>()
  for (const session of sessions) {
    if (session.date >= before) continue
    const week = mondayOf(session.date)
    for (const exercise of session.exercises) {
      const role = roleOf(exercise.exerciseId)
      if (role === undefined) continue
      const weeks = byExercise.get(exercise.exerciseId) ?? new Map<IsoDate, WeekSets>()
      byExercise.set(exercise.exerciseId, weeks)
      const held = weeks.get(week) ?? { light: false, sets: [] }
      weeks.set(week, { light: held.light || exercise.target?.light === true, sets: [...held.sets, ...scoredSets(exercise, role)] })
    }
  }
  const none = new Map<IsoDate, WeekSets>()
  return (id) => byExercise.get(id) ?? none
}

const withoutLoad = (set: ScoredSet) => set.kg === null || set.kg === 0

function weekScore(sets: readonly ScoredSet[], bodyweight: boolean): Score {
  const scores = sets.map((s): Score => (bodyweight ? [s.kg ?? 0, s.reps] : [estimatedOneRepMax(s.kg ?? 0, s.reps), 0]))
  return scores.reduce((best, s) => (beats(s, best) > 0 ? s : best))
}

export function stalledFor(weeks: ReadonlyMap<IsoDate, WeekSets>, run: StallInput): number | null {
  const from = mondayOf(run.since)
  const counted = [...weeks].filter(([week, w]) => week >= from && !w.light && w.sets.length > 0).sort(([a], [b]) => a.localeCompare(b))
  if (counted.length < LEAST_SCORED_WEEKS) return null
  if (run.kept !== undefined) {
    const kept = mondayOf(run.kept)
    if (counted.filter(([week]) => week >= kept).length < STALL_WINDOW) return null
  }
  const bodyweight = counted.some(([, w]) => w.sets.some(withoutLoad))
  const scores = counted.map(([, w]) => weekScore(w.sets, bodyweight))
  const best = scores.slice(0, -STALL_WINDOW).reduce((a, b) => (beats(b, a) > 0 ? b : a))
  if (scores.slice(-STALL_WINDOW).some((s) => beats(s, best) > 0)) return null
  return scores.length - 1 - scores.findIndex((s) => beats(s, best) === 0)
}
