import { B, P, TODAY } from '../../../domain/workoutFixtures.ts'
import type { PlansAndExercises } from '../planChange.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../plansDocument.ts'
import { NO_PLANS, plansAfter } from '../plansAfter.ts'

export const created = plansAfter([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ulf', layout: 'varied', today: TODAY }], NO_PLANS)

export const UPPER = created.plans[0].blocks[0].days[0]

export const BENCH = UPPER.exercises[0].exerciseId

export const day = (state: PlansAndExercises, i = 0) => state.plans[0].blocks[0].days[i]

export const storedPlans = (plans: readonly unknown[], activePlanId: unknown) => ({ version: WORKOUT_PLANS_SCHEMA_VERSION, plans, activePlanId })
