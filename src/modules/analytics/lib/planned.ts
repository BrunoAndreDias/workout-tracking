import { addDays, mondayOf } from '../../../domain/dates.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import type { Role, WorkoutPlanState, WorkoutSession } from '../../../domain/workouts.ts'
import { blockState, startingSets } from '../../block-state/index.ts'
import type { PlannedRow } from './rows.ts'

export function plannedRows(plans: WorkoutPlanState, sessions: readonly WorkoutSession[], today: IsoDate, nameOf: (id: ExerciseId) => string): PlannedRow[] {
  const plan = plans.plans.find((p) => p.id === plans.activePlanId)
  if (!plan?.start) return []
  const rows: PlannedRow[] = []
  for (let week = mondayOf(plan.start.since); week <= mondayOf(today); week = addDays(week, 7)) {
    const { block, light } = blockState(plan, sessions, week)
    const byExercise = new Map<ExerciseId, { role: Role; sets: number }>()
    for (const day of block.days) {
      for (const p of day.exercises) {
        const seen = byExercise.get(p.exerciseId)
        byExercise.set(p.exerciseId, { role: seen?.role ?? p.role, sets: (seen?.sets ?? 0) + startingSets(p.sets, light) })
      }
    }
    for (const [exerciseId, { role, sets }] of byExercise) rows.push({ week, exerciseId, exercise: nameOf(exerciseId), role, sets, light })
  }
  return rows
}
