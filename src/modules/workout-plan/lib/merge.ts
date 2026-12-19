import { withIdsMapped } from '../../../domain/ids.ts'
import { mapDays, withPlan } from '../../../domain/splits.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { WorkoutPlan, WorkoutPlanState } from '../../../domain/workouts.ts'
import { mapBlocks } from './blocks.ts'
import { brokenPlanRule } from './check.ts'
import type { PlanRule } from './check.ts'

type PlansMerged = { readonly kind: 'accepted'; readonly plans: WorkoutPlanState } | { readonly kind: 'refused'; readonly rule: PlanRule }

const mapPlanExercises = (plan: WorkoutPlan, mapId: (id: ExerciseId) => ExerciseId): WorkoutPlan =>
  withPlan(plan, (p) => ({
    ...p,
    earlyLight: p.earlyLight.map((w) => ({ ...w, exerciseIds: w.exerciseIds && w.exerciseIds.map(mapId) })),
    blocks: mapBlocks(p.blocks, (b) => ({ ...b, days: mapDays(b, (d) => ({ ...d, exercises: withIdsMapped(d.exercises, mapId), ...(d.supersets && { supersets: d.supersets.map((s) => s.map(mapId)) }) })), runs: withIdsMapped(b.runs, mapId) })),
  }))

export function mergePlans(current: WorkoutPlanState, incoming: readonly WorkoutPlan[], mapId: (id: ExerciseId) => ExerciseId): PlansMerged {
  const planIds = new Set(current.plans.map((p) => p.id))
  const added = incoming.filter((p) => !planIds.has(p.id)).map((p) => mapPlanExercises(p, mapId))
  const all = [...current.plans, ...added]
  const plans = { plans: all, activePlanId: current.activePlanId ?? all[0]?.id ?? null }
  const rule = brokenPlanRule(plans)
  return rule === null ? { kind: 'accepted', plans } : { kind: 'refused', rule }
}
