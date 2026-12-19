import { addDays, daysBetween, mondayOf } from '../../../domain/dates.ts'
import { blockExercises } from '../../../domain/exerciseRuns.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { aimedAt, isDone } from '../../../domain/workouts.ts'
import type { SessionExercise, WorkoutBlock, WorkoutSession } from '../../../domain/workouts.ts'
import { blockRoles } from './runs.ts'
import { exerciseWeeks } from './stall.ts'
import type { WeekBest } from './stall.ts'

const FALL = 0.05

const EPSILON = 1e-9

type MoveChange = { readonly kind: 'percent'; readonly by: number } | { readonly kind: 'kg'; readonly by: number } | { readonly kind: 'reps'; readonly by: number }

export interface LastWeekMove {
  readonly exerciseId: ExerciseId
  readonly kind: 'fall' | 'rise' | 'lowered'
  readonly change: MoveChange
}

export type LastWeek =
  | { readonly kind: 'none' }
  | { readonly kind: 'light'; readonly week: IsoDate }
  | {
      readonly kind: 'compared'
      readonly week: IsoDate
      readonly fell: number
      readonly rose: number
      readonly same: number
      readonly lowered: number
      readonly moves: readonly LastWeekMove[]
    }

type Verdict = { readonly kind: 'fall' | 'rise'; readonly change: MoveChange } | { readonly kind: 'same' }

function percentVerdict(now: number, before: number): Verdict {
  const ratio = (now - before) / before
  if (ratio <= -FALL + EPSILON) return { kind: 'fall', change: { kind: 'percent', by: Math.round(-ratio * 100) } }
  return now - before > EPSILON ? { kind: 'rise', change: { kind: 'percent', by: Math.max(1, Math.round(ratio * 100)) } } : { kind: 'same' }
}

function bodyweightVerdict(now: readonly [number, number], before: readonly [number, number]): Verdict {
  const kg = now[0] - before[0]
  if (kg !== 0) return { kind: kg < 0 ? 'fall' : 'rise', change: { kind: 'kg', by: Math.round(kg * 100) / 100 } }
  const reps = now[1] - before[1]
  if (reps <= -1 && before[1] > 0 && -reps / before[1] >= FALL - EPSILON) return { kind: 'fall', change: { kind: 'reps', by: reps } }
  return reps > 0 ? { kind: 'rise', change: { kind: 'reps', by: reps } } : { kind: 'same' }
}

function verdictOf(now: WeekBest, before: WeekBest): Verdict {
  if (now.withoutLoad || before.withoutLoad) return bodyweightVerdict(now.bodyweight, before.bodyweight)
  return before.oneRepMax[0] > 0 ? percentVerdict(now.oneRepMax[0], before.oneRepMax[0]) : { kind: 'same' }
}

function exercisesIn(sessions: readonly WorkoutSession[], week: IsoDate, exerciseId: ExerciseId): SessionExercise[] {
  return sessions
    .filter((s) => mondayOf(s.date) === week)
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((s) => s.exercises.filter((e) => e.exerciseId === exerciseId && e.sets.some(isDone)))
}

function loweredByPlan(sessions: readonly WorkoutSession[], exerciseId: ExerciseId, week: IsoDate, previous: IsoDate): boolean {
  const now = exercisesIn(sessions, week, exerciseId)
  if (now.some((e) => e.lowerLoad === true)) return true
  const first = now.find((e) => e.target)?.target
  const last = exercisesIn(sessions, previous, exerciseId)
    .reverse()
    .find((e) => e.target)?.target
  if (!first || !last) return false
  const lowerKg = first.kg !== null && last.kg !== null && first.kg < last.kg
  const aim = aimedAt(first)
  const before = aimedAt(last)
  return lowerKg || aim.min !== before.min || aim.max !== before.max
}

interface Counted {
  fell: number
  rose: number
  same: number
  lowered: number
  ranLight: number
  ranNormal: number
  unmatched: boolean
  moves: LastWeekMove[]
}

type WeeksOf = ReturnType<typeof exerciseWeeks>

function compareWeek(block: WorkoutBlock, sessions: readonly WorkoutSession[], week: IsoDate, weeksOf: WeeksOf): Counted {
  const counted: Counted = { fell: 0, rose: 0, same: 0, lowered: 0, ranLight: 0, ranNormal: 0, unmatched: false, moves: [] }
  for (const exerciseId of blockExercises(block)) {
    const weeks = weeksOf(exerciseId)
    const now = weeks.get(week)
    if (!now?.done) continue
    if (now.light) {
      counted.ranLight++
      continue
    }
    const before = [...weeks].filter(([w, best]) => w < week && best.done && !best.light).sort(([a], [b]) => b.localeCompare(a))[0]
    if (!before) {
      counted.unmatched = true
      continue
    }
    counted.ranNormal++
    const verdict = verdictOf(now, before[1])
    if (verdict.kind === 'same') counted.same++
    else if (verdict.kind === 'rise') {
      counted.rose++
      counted.moves.push({ exerciseId, kind: 'rise', change: verdict.change })
    } else if (loweredByPlan(sessions, exerciseId, week, before[0])) {
      counted.lowered++
      counted.moves.push({ exerciseId, kind: 'lowered', change: verdict.change })
    } else {
      counted.fell++
      counted.moves.push({ exerciseId, kind: 'fall', change: verdict.change })
    }
  }
  return counted
}

const FIRST_LOOKBACK_WEEKS = 1

export function lastWeekOf(blockOf: (week: IsoDate) => WorkoutBlock, sessions: readonly WorkoutSession[], today: IsoDate): LastWeek {
  const current = mondayOf(today)
  let week: IsoDate | null = null
  let earliest: IsoDate | null = null
  for (const s of sessions) {
    const monday = mondayOf(s.date)
    if (monday >= current || !s.exercises.some((e) => e.sets.some(isDone))) continue
    if (week === null || monday > week) week = monday
    if (earliest === null || monday < earliest) earliest = monday
  }
  if (week === null || earliest === null) return { kind: 'none' }
  const block = blockOf(week)
  const roleOf = blockRoles(block)
  let from = addDays(week, -7 * FIRST_LOOKBACK_WEEKS)
  let counted = compareWeek(block, sessions, week, exerciseWeeks(sessions, from, current, roleOf))
  while (counted.unmatched && from > earliest) {
    from = addDays(week, -2 * daysBetween(from, week))
    counted = compareWeek(block, sessions, week, exerciseWeeks(sessions, from, current, roleOf))
  }
  if (counted.ranLight > 0 && counted.ranNormal === 0) return { kind: 'light', week }
  const order = { fall: 0, lowered: 1, rise: 2 } as const
  const { fell, rose, same, lowered, moves } = counted
  return { kind: 'compared', week, fell, rose, same, lowered, moves: moves.sort((a, b) => order[a.kind] - order[b.kind]) }
}
