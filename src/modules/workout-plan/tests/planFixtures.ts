import { B, P, TODAY } from '../../../domain/workoutFixtures.ts'
import type { Exercise, WorkoutPlanState } from '../../../domain/workouts.ts'
import { changePlans } from '../planChange.ts'
import type { PlanChange } from '../planChange.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../plansDocument.ts'

export interface Plans extends WorkoutPlanState {
  readonly exercises: readonly Exercise[]
}

const EMPTY: Plans = { plans: [], activePlanId: null, exercises: [] }

const apply = (state: Plans, change: PlanChange): Plans => {
  const next = changePlans(state, state.exercises, change)
  return next.plans === state && next.exercises === state.exercises ? state : { ...next.plans, exercises: next.exercises }
}

export const run = (changes: PlanChange[], from: Plans = EMPTY): Plans => changes.reduce(apply, from)

export const created = run([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ppf', today: TODAY }])

export const PUSH = created.plans[0].blocks[0].days[0]

export const BENCH = PUSH.exercises[0].exerciseId

export const day = (state: Plans, i = 0) => state.plans[0].blocks[0].days[i]

export const storedPlans = (plans: readonly unknown[], activePlanId: unknown) => ({ version: WORKOUT_PLANS_SCHEMA_VERSION, plans, activePlanId })
