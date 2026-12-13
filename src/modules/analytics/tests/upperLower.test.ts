import { describe, expect, it } from 'vitest'
import { date } from '../../../domain/workoutFixtures.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { PUSH_PULL_EXERCISES, pushPullPlans } from '../../workout-plan/testing.ts'
import { chartRows } from '../index.ts'

const V6_PLANS = 6

describe('chartRows: Push and Pull plans stored before version 7', () => {
  it('plans the week from the Upper and Lower days the app converts them to', () => {
    const docs = {
      exercises: JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: PUSH_PULL_EXERCISES }),
      workoutPlans: JSON.stringify(pushPullPlans(V6_PLANS)),
      workoutSessions: null,
    }
    const planned = chartRows(docs, date('2026-09-07')).planned.map((p) => p.exercise)
    expect(planned).toContain('Leg Press')
    expect(planned).not.toContain('Supino')
  })
})
