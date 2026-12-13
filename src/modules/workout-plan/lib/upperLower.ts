import { mint } from '../../../domain/brands.ts'
import type { CatalogId } from '../../../domain/catalogEntries.ts'
import { parseIsoDate } from '../../../domain/dates.ts'
import { catalogById } from '../../../domain/exerciseCatalog.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'
import { hasId, isExerciseId } from '../../../domain/ids.ts'
import { findExercise } from '../../../domain/names.ts'
import { isRecord } from '../../../domain/records.ts'
import { DEFAULT_SETS, ROLE_REPS, ROLE_WEEKS, SPLITS } from '../../../domain/splits.ts'
import type { DaySpec } from '../../../domain/splits.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { BlockOf, Exercise, PlanOf, WorkoutDay, WorkoutPlanState } from '../../../domain/workouts.ts'
import { mapBlocks } from './blocks.ts'
import type { PlansAndExercises } from './change.ts'
import { brokenPlanRule } from './check.ts'
import { UPPER_LOWER_SINCE } from './document.ts'
import { syncRuns } from './runs.ts'

const CONVERSION_SHIPPED_ON = expectPresent(parseIsoDate('2026-12-13'))

type IdOf = (catalogId: CatalogId) => ExerciseId

function refilledDay(day: WorkoutDay, spec: DaySpec, idOf: IdOf): WorkoutDay {
  const exercises = spec.slots.map((slot) => ({ exerciseId: idOf(slot.exercise), role: slot.role, sets: DEFAULT_SETS, reps: ROLE_REPS[slot.role] }))
  const cardio = day.cardio && { ...day.cardio, at: Math.min(day.cardio.at, exercises.length) }
  return { id: day.id, name: spec.name, exercises, ...(cardio && { cardio }) }
}

function refilledBlock(block: BlockOf<'ulf'>, idOf: IdOf): BlockOf<'ulf'> {
  const [upperSpec, lowerSpec] = SPLITS.ulf.days
  const [upper, lower, fullBody] = block.days
  const days = [refilledDay(upper, upperSpec, idOf), refilledDay(lower, lowerSpec, idOf), fullBody] as const
  const fresh = days.flatMap((d) => d.exercises.map((p) => ({ exerciseId: p.exerciseId, weeks: ROLE_WEEKS[p.role], since: CONVERSION_SHIPPED_ON })))
  return syncRuns({ ...block, days }, fresh)
}

const refilledPlan = (plan: PlanOf<'ulf'>, idOf: IdOf): PlanOf<'ulf'> => ({ ...plan, blocks: mapBlocks(plan.blocks, (b) => refilledBlock(b, idOf)) })

function freeId(exercises: readonly Exercise[], catalogId: CatalogId): ExerciseId {
  const base = `upper-lower-${catalogId}`
  let id = mint(base, isExerciseId)
  for (let n = 2; hasId(exercises, id); n++) id = mint(`${base}-${n}`, isExerciseId)
  return id
}

const storedBefore = (doc: unknown, version: number): boolean => isRecord(doc) && typeof doc.version === 'number' && doc.version < version

export function upperLowerPlans(doc: unknown, state: WorkoutPlanState, exercises: readonly Exercise[]): PlansAndExercises | null {
  if (!storedBefore(doc, UPPER_LOWER_SINCE) || !state.plans.some((p) => p.split === 'ulf')) return null
  let known = exercises
  const idOf: IdOf = (catalogId) => {
    const name = catalogById(catalogId).name
    const found = findExercise(known, name)
    if (found) return found.id
    const id = freeId(known, catalogId)
    known = [...known, { id, name }]
    return id
  }
  const plans = state.plans.map((p) => (p.split === 'ulf' ? refilledPlan(p, idOf) : p))
  const next = { plans, activePlanId: state.activePlanId }
  const broken = brokenPlanRule(next)
  if (broken) throw new Error(`The Upper and Lower days break a plan rule: ${broken}`)
  return { ...next, exercises: known }
}
