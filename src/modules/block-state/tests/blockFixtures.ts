import type { ExerciseId } from '../../../domain/types.ts'
import { block, cycle as planOf, date, ids, planned, REMO, SQUAT, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { BlockOf, PlanOf, WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'
import { blockState } from '../index.ts'

const day3 = (prefix: string, exercises: ExerciseId[]): BlockOf<'ppf'>['days'] => [
  { id: ids.day(`${prefix}1`), name: `${prefix}1`, exercises: exercises.map((e) => planned(e, 'main')) },
  { id: ids.day(`${prefix}2`), name: `${prefix}2`, exercises: [] },
  { id: ids.day(`${prefix}3`), name: `${prefix}3`, exercises: [] },
]

export const BLOCK_A = block('A', 2, day3('a', [SQUAT, SUPINO]))

export const BLOCK_B = block('B', 1, day3('b', [SQUAT, REMO]))

export const cycle = (startOn: string | null, blocks: PlanOf<'ppf'>['blocks'] = [BLOCK_A, BLOCK_B], blockId = 'A'): WorkoutPlan => planOf(startOn, blocks, blockId)

export const where = (plan: WorkoutPlan, sessions: WorkoutSession[], on: string) => {
  const s = blockState(plan, sessions, date(on))
  return s.week === null ? null : { block: s.block.name, week: s.week, movedFrom: s.movedFrom?.name ?? null }
}

export const MONDAY = '2026-10-05'
