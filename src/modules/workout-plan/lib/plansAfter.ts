import { changePlans } from './change.ts'
import type { PlanChange, PlansAndExercises } from './change.ts'

export const NO_PLANS: PlansAndExercises = { plans: [], activePlanId: null, exercises: [] }

function withChange<S extends PlansAndExercises>(state: S, change: PlanChange): S {
  const next = changePlans(state, change)
  switch (next.kind) {
    case 'accepted':
      return { ...state, ...next.state }
    case 'unchanged':
      return state
    case 'refused':
      throw new Error(`Plan change ${next.reason.change} refused: ${next.reason.rule}`)
  }
}

export const plansAfter = <S extends PlansAndExercises>(changes: readonly PlanChange[], from: S): S => changes.reduce(withChange, from)
