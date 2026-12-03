import type { ExerciseId } from './types.ts'
import { mint } from './brands.ts'
import { parseIsoDate } from './dates.ts'
import { isExerciseId, isGymId, isWorkoutBlockId, isWorkoutDayId, isWorkoutPlanId, isWorkoutSessionId } from './ids.ts'
import { isCustomEquipmentId } from './equipment.ts'
import { isLocalDateTime } from './notes.ts'
import { blockPosition } from './blocks.ts'
import { equipmentReducer, freshEquipment } from './equipment.ts'
import type { EquipmentAction } from './equipment.ts'
import type { TimedNote } from './notes.ts'
import { emptyWorkouts } from './workouts.ts'
import { workoutReducer } from './workoutReducer.ts'
import type { BlockOf, LoggedSet, PlanOf, PlannedExercise, WorkoutDay, WorkoutPlan, WorkoutSession, WorkoutState } from './workouts.ts'
import type { WorkoutAction } from './workoutReducer.ts'

export const date = (s: string) => {
  const parsed = parseIsoDate(s)
  if (parsed === null) throw new Error(`"${s}" is not a real date`)
  return parsed
}

export const at = (s: string) => mint(s, isLocalDateTime)

export const ids = {
  exercise: (s: string) => mint(s, isExerciseId),
  plan: (s: string) => mint(s, isWorkoutPlanId),
  block: (s: string) => mint(s, isWorkoutBlockId),
  day: (s: string) => mint(s, isWorkoutDayId),
  session: (s: string) => mint(s, isWorkoutSessionId),
  gym: (s: string) => mint(s, isGymId),
  material: (s: string) => mint(s, isCustomEquipmentId),
}

export const SUPINO = ids.exercise('ex-supino')

export const REMO = ids.exercise('ex-remo')

export const SQUAT = ids.exercise('ex-agachamento')

export const note = (text: string, time = '2026-05-01T21:00:00'): TimedNote => ({ text, createdAt: at(time), updatedAt: at(time) })

export const CASA = ids.gym('gym-casa')

export const ELASTICOS = ids.material('mat:elasticos')

export const material = (...actions: EquipmentAction[]) => actions.reduce(equipmentReducer, freshEquipment())

export const done = (reps: number, kg: number | null, rir: number | null = null): LoggedSet => ({ done: true, reps, kg, rir })

export const pending = (reps: number | null, kg: number | null, rir: number | null = null): LoggedSet => ({ done: false, reps, kg, rir })

export const session = (id: string, on: string, exercises: WorkoutSession['exercises'], workoutDayId: string | null = null): WorkoutSession => ({
  id: ids.session(id),
  date: date(on),
  workoutDayId: workoutDayId === null ? null : ids.day(workoutDayId),
  exercises,
})

export const planned = (exerciseId: ExerciseId, role: PlannedExercise['role'], sets = 3, reps = { min: 6, max: 8 }): PlannedExercise => ({ exerciseId, role, sets, reps, weeks: null, since: null })

export const PEITO: WorkoutDay = { id: ids.day('d-peito'), name: 'Peito', exercises: [planned(SUPINO, 'main', 4), planned(REMO, 'isolation', 2, { min: 10, max: 15 })] }

export const HISTORY = [
  session('s1', '2026-10-01', [{ exerciseId: SUPINO, sets: [done(8, 60), done(7, 60)] }]),
  session('s2', '2026-10-03', [{ exerciseId: SUPINO, sets: [done(7, 62.5, 2), done(7, 62.5, 2), pending(7, 62.5)], target: { kg: 62.5, reps: 7, rir: 2 } }]),
  session('s3', '2026-10-05', [{ exerciseId: SUPINO, sets: [pending(9, 65)] }]),
  session('s4', '2026-10-09', [{ exerciseId: SUPINO, sets: [done(10, 70)] }]),
]

export const run = (actions: WorkoutAction[], from: WorkoutState = emptyWorkouts()) => actions.reduce(workoutReducer, from)

export const P = ids.plan('p1')

export const B = ids.block('b1')

export const S1 = ids.session('s1')

export const TODAY = date('2026-11-02')

export const created = run([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ppf', today: TODAY }])

export const PUSH = created.plans[0].blocks[0].days[0]

export const BENCH = PUSH.exercises[0].exerciseId

export const day = (state: WorkoutState, i = 0) => state.plans[0].blocks[0].days[i]

const day3 = (prefix: string, exercises: ExerciseId[]): BlockOf<'ppf'>['days'] => [
  { id: ids.day(`${prefix}1`), name: `${prefix}1`, exercises: exercises.map((e) => planned(e, 'main')) },
  { id: ids.day(`${prefix}2`), name: `${prefix}2`, exercises: [] },
  { id: ids.day(`${prefix}3`), name: `${prefix}3`, exercises: [] },
]

export const block = (id: string, weeks: number, days: BlockOf<'ppf'>['days']): BlockOf<'ppf'> => ({
  id: ids.block(id),
  name: `Bloco ${id}`,
  weeks,
  light: false,
  days,
})

export const BLOCK_A = block('A', 2, day3('a', [SQUAT, SUPINO]))

export const BLOCK_B = block('B', 1, day3('b', [SQUAT, REMO]))

export const cycle = (startOn: string | null, blocks: PlanOf<'ppf'>['blocks'] = [BLOCK_A, BLOCK_B], blockId = 'A'): WorkoutPlan => ({
  id: ids.plan('p'),
  name: 'Força',
  split: 'ppf',
  blocks,
  start: startOn === null ? null : { blockId: ids.block(blockId), since: date(startOn) },
})

export const trained = (on: string, dayId: string | null = null) => session(`s-${on}`, on, [{ exerciseId: SQUAT, sets: [done(5, 100)] }], dayId)

export const where = (plan: WorkoutPlan, sessions: WorkoutSession[], on: string) => {
  const p = blockPosition(plan, sessions, date(on))
  return p && { block: p.block.name, week: p.week, movedFrom: p.movedFrom?.name ?? null }
}

export const MONDAY = '2026-10-05'
