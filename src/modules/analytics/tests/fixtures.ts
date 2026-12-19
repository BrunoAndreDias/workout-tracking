import { block, date, done, ids, planned } from '../../../domain/workoutFixtures.ts'
import type { BlockOf, PlanOf, WorkoutSession } from '../../../domain/workouts.ts'
import { chartRows } from '../index.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'

export const BENCH = ids.exercise('ex-bench')
export const RDL = ids.exercise('ex-rdl')
export const PULL = ids.exercise('ex-pull')
export const PLANK = ids.exercise('ex-plank')

const EXERCISES = [
  { id: BENCH, name: 'Flat Barbell Bench Press' },
  { id: RDL, name: 'Barbell Romanian Deadlifts' },
  { id: PULL, name: 'Pull-Ups' },
  { id: PLANK, name: 'Prancha com peso' },
]

const daysA: BlockOf<'ulf'>['days'] = [
  { id: ids.day('a1'), name: 'Upper', exercises: [planned(BENCH, 'main', 4), planned(RDL, 'secondary', 3)] },
  { id: ids.day('a2'), name: 'Lower', exercises: [planned(PULL, 'isolation', 2)] },
  { id: ids.day('a3'), name: 'Full body', exercises: [] },
]

const daysB: BlockOf<'ulf'>['days'] = [
  { id: ids.day('b1'), name: 'Upper leve', exercises: [planned(BENCH, 'main', 2)] },
  { id: ids.day('b2'), name: 'Lower leve', exercises: [] },
  { id: ids.day('b3'), name: 'Full body leve', exercises: [] },
]

export const PLAN: PlanOf<'ulf'> = {
  id: ids.plan('p'),
  name: 'Força',
  split: 'ulf',
  blocks: [{ ...block('A', 2, daysA), lightEvery: 2 }, { ...block('B', 1, daysB), lightEvery: 1 }],
  start: { blockId: ids.block('A'), since: date('2026-10-05') },
  earlyLight: [],
}

const stored = (sessions: readonly WorkoutSession[], plan: PlanOf<'ulf'>) => ({
  exercises: JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: EXERCISES }),
  workoutPlans: JSON.stringify({ version: WORKOUT_PLANS_SCHEMA_VERSION, plans: [plan], activePlanId: plan.id }),
  workoutSessions: JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions }),
})

export const rowsOf = (sessions: readonly WorkoutSession[], today = '2026-10-21', plan: PlanOf<'ulf'> = PLAN) => chartRows(stored(sessions, plan), date(today))

export const benchSet = (reps: number, kg: number | null, rir: number | null = null) => ({ exerciseId: BENCH, sets: [done(reps, kg, rir)] })
