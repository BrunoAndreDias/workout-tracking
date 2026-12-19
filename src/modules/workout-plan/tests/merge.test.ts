import { describe, expect, it } from 'vitest'
import { block, cycle, date, ids, P, PEITO, REMO, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { WorkoutDay, WorkoutPlan, WorkoutPlanState } from '../../../domain/workouts.ts'
import { mergePlans } from '../plansMerge.ts'
import { BENCH, created, UPPER } from './planFixtures.ts'

const mine: WorkoutPlanState = { plans: created.plans, activePlanId: created.activePlanId }
const rest = (id: string): WorkoutDay => ({ id: ids.day(id), name: id, exercises: [] })
const filePlan = (planId: string, blockId: string, first: WorkoutDay = PEITO): WorkoutPlan => ({ ...cycle(null, [block(blockId, 4, [first, rest(`${blockId}-2`), rest(`${blockId}-3`)])], blockId), id: ids.plan(planId) })
const FILE = filePlan('p-file', 'b-file')
const asIs = (id: ExerciseId) => id

describe('merging a file’s Workout Plans', () => {
  it('adds the plans whose ids are new and keeps the active plan', () => {
    const merged = mergePlans(mine, [{ ...created.plans[0], name: 'Do ficheiro' }, FILE], asIs)
    expect(merged).toEqual({ kind: 'accepted', plans: { plans: [created.plans[0], FILE], activePlanId: P } })
  })

  it('makes the first added plan active when there was none', () => {
    expect(mergePlans({ plans: [], activePlanId: null }, [FILE], asIs)).toEqual({ kind: 'accepted', plans: { plans: [FILE], activePlanId: FILE.id } })
  })

  it('gives the added plans’ days and runs the Exercise ids the mapping names', () => {
    const merged = mergePlans(mine, [FILE], (id) => (id === SUPINO ? BENCH : id))
    if (merged.kind !== 'accepted') throw new Error(merged.rule)
    const added = merged.plans.plans[1].blocks[0]
    expect(added.days[0].exercises.map((p) => p.exerciseId)).toEqual([BENCH, REMO])
    expect(added.runs.map((r) => r.exerciseId)).toEqual([BENCH, REMO])
  })

  it('gives the added plans’ early light weeks the Exercise ids the mapping names', () => {
    const withEarly = { ...FILE, earlyLight: [{ from: date('2026-11-09'), exerciseIds: [SUPINO] }, { from: date('2026-11-16'), exerciseIds: null }] }
    const merged = mergePlans(mine, [withEarly], (id) => (id === SUPINO ? BENCH : id))
    if (merged.kind !== 'accepted') throw new Error(merged.rule)
    expect(merged.plans.plans[1].earlyLight).toEqual([{ from: '2026-11-09', exerciseIds: [BENCH] }, { from: '2026-11-16', exerciseIds: null }])
  })

  it('refuses a file plan whose block id the user already has', () => {
    expect(mergePlans(mine, [filePlan('p-file', 'b1')], asIs)).toEqual({ kind: 'refused', rule: 'block ids are unique' })
  })

  it('refuses a file plan whose day id the user already has', () => {
    expect(mergePlans(mine, [filePlan('p-file', 'b-file', { ...PEITO, id: UPPER.id })], asIs)).toEqual({ kind: 'refused', rule: 'day ids are unique across every plan' })
  })
})
