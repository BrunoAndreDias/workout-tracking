import { mondayOf } from '../../../domain/dates.ts'
import { daysOf } from '../../../domain/splits.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { Role, WorkoutBlock, WorkoutSession } from '../../../domain/workouts.ts'
import { exerciseWeeks, stalledFor } from './stall.ts'
import type { RunReview, RunState } from './state.ts'
import type { TrainingWeeks } from './trainingWeeks.ts'

export function blockRoles(block: WorkoutBlock): (id: ExerciseId) => Role | undefined {
  const roles = new Map<ExerciseId, Role>()
  for (const day of daysOf(block)) {
    for (const p of day.exercises) if (roles.get(p.exerciseId) !== 'main') roles.set(p.exerciseId, p.role)
  }
  return (id) => roles.get(id)
}

export function exerciseRuns(block: WorkoutBlock, sessions: readonly WorkoutSession[], trained: TrainingWeeks, blockWeek: number): RunState[] {
  const roleOf = blockRoles(block)
  const firstRun = block.runs.reduce((first, r) => (r.since < first ? r.since : first), trained.firstOfLast(0))
  const weeksOf = exerciseWeeks(sessions, mondayOf(firstRun), trained.firstOfLast(blockWeek - 1), roleOf)
  return block.runs.map((run) => {
    const done = trained.since(mondayOf(run.since))
    const counted = run.kept === undefined ? done : trained.since(mondayOf(run.kept))
    const role = roleOf(run.exerciseId) ?? 'isolation'
    const principal = role === 'main'
    const dayIds = daysOf(block).flatMap((d) => (d.exercises.some((p) => p.exerciseId === run.exerciseId) ? [d.id] : []))
    const base = { exerciseId: run.exerciseId, dayIds, weeks: run.weeks, done, week: done + 1, keptWeek: run.kept === undefined ? null : counted + 1, principal }
    const stalled = stalledFor(weeksOf(run.exerciseId), { since: run.since, kept: run.kept })
    const due = (review: RunReview): RunState => ({ ...base, status: 'due', review })
    if (stalled !== null) return due({ kind: 'stalled', weeks: stalled })
    if (principal || run.weeks === null || counted < run.weeks) return { ...base, status: 'running' }
    if (counted - (blockWeek - 1) >= run.weeks) return due({ kind: 'length' })
    return { ...base, status: 'nextBlock' }
  })
}
