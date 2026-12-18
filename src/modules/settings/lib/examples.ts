import { blockExercises } from '../../../domain/exerciseRuns.ts'
import { MAX_TYPED } from '../../../domain/numbers.ts'
import { steppedLoad } from '../../../domain/progression.ts'
import type { LoadBand } from '../../../domain/progression.ts'
import { blocksOf } from '../../../domain/splits.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { isDone } from '../../../domain/workouts.ts'
import type { WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'

export interface LoadExample {
  readonly load: number
  readonly next: number | null
  readonly percent: number | null
  readonly afterThree: number | null
  readonly outsideRange: boolean
}

const SAMPLE_LOADS: readonly number[] = [10, 25, 60, 100, 150]
const ACSM_PERCENT = { min: 2, max: 10 }

export function activePlanLoads(plan: WorkoutPlan | undefined, sessions: readonly WorkoutSession[]): number[] {
  if (!plan) return []
  const planned = new Set(blocksOf(plan).flatMap(blockExercises))
  const latest = new Map<ExerciseId, { readonly date: IsoDate; readonly kg: number | null }>()
  for (const session of sessions) {
    for (const exercise of session.exercises) {
      const kg = exercise.sets.filter(isDone).at(-1)?.kg
      const seen = latest.get(exercise.exerciseId)
      if (kg === undefined || !planned.has(exercise.exerciseId) || (seen && seen.date > session.date)) continue
      latest.set(exercise.exerciseId, { date: session.date, kg })
    }
  }
  return [...latest.values()].flatMap(({ kg }) => (kg !== null && kg > 0 && kg <= MAX_TYPED ? [kg] : []))
}

function pickLoads(loads: readonly number[]): readonly number[] {
  if (loads.length === 0) return SAMPLE_LOADS
  const sorted = [...new Set(loads)].sort((a, b) => a - b)
  const picked = [sorted[0], sorted[Math.floor((sorted.length - 1) / 2)], sorted[sorted.length - 1]]
  return [...new Set(picked)].flatMap((load) => (load === undefined ? [] : [load]))
}

function example(load: number, bands: readonly LoadBand[]): LoadExample {
  const next = steppedLoad(load, 1, bands)
  const second = next === null ? null : steppedLoad(next, 1, bands)
  const afterThree = second === null ? null : steppedLoad(second, 1, bands)
  const percent = next === null ? null : ((next - load) / load) * 100
  const outsideRange = percent !== null && (percent < ACSM_PERCENT.min || percent > ACSM_PERCENT.max)
  return { load, next, percent, afterThree, outsideRange }
}

export const loadExamples = (loads: readonly number[], bands: readonly LoadBand[]): LoadExample[] => pickLoads(loads).map((load) => example(load, bands))
