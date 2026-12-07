import type { ExerciseId } from './types.ts'
import { mint } from './brands.ts'
import { parseIsoDate } from './dates.ts'
import { isExerciseId, isGymId, isWorkoutBlockId, isWorkoutDayId, isWorkoutPlanId, isWorkoutSessionId } from './ids.ts'
import { isLocalDateTime } from './notes.ts'
import { equipmentReducer, freshEquipment, isCustomEquipmentId } from './equipment.ts'
import type { EquipmentAction } from './equipment.ts'
import type { TimedNote } from './notes.ts'
import { emptyWorkouts } from './workouts.ts'
import { syncRuns } from './exerciseRuns.ts'
import { workoutReducer } from './workoutReducer.ts'
import type { BlockOf, ExerciseRun, LoggedSet, PlanOf, PlannedExercise, WorkoutDay, WorkoutPlan, WorkoutSession, WorkoutState } from './workouts.ts'
import type { WorkoutAction } from './workoutReducer.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION, WORKOUT_SESSIONS_SCHEMA_VERSION } from './workoutStorage.ts'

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

export const planned = (exerciseId: ExerciseId, role: PlannedExercise['role'], sets = 3, reps = { min: 6, max: 8 }): PlannedExercise => ({ exerciseId, role, sets, reps })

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

export const exerciseRun = (exerciseId: ExerciseId, weeks: number | null, since: string): ExerciseRun => ({ exerciseId, weeks, since: date(since) })

const RUNS_SINCE = '2026-01-05'

export const block = (id: string, weeks: number, days: BlockOf<'ppf'>['days']): BlockOf<'ppf'> =>
  syncRuns(
    { id: ids.block(id), name: `Bloco ${id}`, weeks, light: false, days, runs: [] },
    days.flatMap((d) => d.exercises.map((p) => exerciseRun(p.exerciseId, null, RUNS_SINCE))),
  )

export const cycle = (startOn: string | null, blocks: PlanOf<'ppf'>['blocks'], blockId: string): WorkoutPlan => ({
  id: ids.plan('p'),
  name: 'Força',
  split: 'ppf',
  blocks,
  start: startOn === null ? null : { blockId: ids.block(blockId), since: date(startOn) },
})

export const trained = (on: string, dayId: string | null = null) => session(`s-${on}`, on, [{ exerciseId: SQUAT, sets: [done(5, 100)] }], dayId)

export const storedSessions = (sessions: readonly unknown[]) => ({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions })

export const storedPlans = (plans: readonly unknown[], activePlanId: unknown) => ({ version: WORKOUT_PLANS_SCHEMA_VERSION, plans, activePlanId })

export const newerVersion = (current: number) => current + 1
