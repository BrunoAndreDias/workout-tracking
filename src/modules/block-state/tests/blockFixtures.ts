import type { ExerciseId } from '../../../domain/types.ts'
import { block, date, ids, planned, REMO, SQUAT, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { BlockOf, PlanOf, WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'
import { blockState } from '../index.ts'

const day3 = (prefix: string, exercises: ExerciseId[]): BlockOf<'ulf'>['days'] => [
  { id: ids.day(`${prefix}1`), name: `${prefix}1`, exercises: exercises.map((e) => planned(e, 'main')) },
  { id: ids.day(`${prefix}2`), name: `${prefix}2`, exercises: [] },
  { id: ids.day(`${prefix}3`), name: `${prefix}3`, exercises: [] },
]

export const BLOCK_A = block('A', 2, day3('a', [SQUAT, SUPINO]))

export const BLOCK_B = block('B', 1, day3('b', [SQUAT, REMO]))

export const BLOCKS_AB: PlanOf<'ulf'>['blocks'] = [BLOCK_A, BLOCK_B]

export const where = (plan: WorkoutPlan, sessions: WorkoutSession[], on: string) => {
  const { position } = blockState(plan, sessions, date(on))
  switch (position.kind) {
    case 'notStarted':
      return position
    case 'startsLater':
      return { kind: position.kind, startBlock: position.startBlock.name }
    case 'inBlock':
      return { block: position.block.name, week: position.week, movedFrom: position.entered?.from.name ?? null }
  }
}

export const MONDAY = '2026-10-05'
