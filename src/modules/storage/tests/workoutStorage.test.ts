import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { parseWorkoutSessions } from '../../workout-session/sessionsDocument.ts'
import { parseWorkoutPlans, WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { storedSessions } from '../../workout-session/testing.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'
import { openOn } from './pages.ts'

const SET = { done: true, kg: 62.5, reps: 8, rir: 2 }
const SESSION = {
  id: 's1',
  date: '2026-10-06',
  workoutDayId: 'd1',
  exercises: [
    {
      exerciseId: 'e1',
      sets: [SET, { done: true, kg: null, reps: 10, rir: null }, { done: false, kg: 60, reps: 8, rir: null }],
      target: { kg: 62.5, reps: 8, rir: 2 },
      note: { text: 'Pulso dir. a doer na última', createdAt: '2026-10-06T19:12:00', updatedAt: '2026-10-06T19:12:00' },
    },
  ],
  note: { text: 'Ombro ok', createdAt: '2026-10-06T19:30:00', updatedAt: '2026-10-06T19:41:00' },
}
const sessions = (...list: unknown[]) => storedSessions(list)

const ROW = { exerciseId: 'e1', role: 'main', sets: 4, reps: { min: 6, max: 6 } }
const RUN = { exerciseId: 'e1', weeks: 10, since: '2026-09-28' }
const day = (id: string, exercises: object[] = []) => ({ id, name: id, exercises })
const DAYS = [day('d1', [ROW]), day('d2'), day('d3')]
const BLOCK = { id: 'b1', name: 'Bloco A', weeks: 2, light: true, days: DAYS, runs: [RUN] }
const PLAN = { id: 'p1', name: 'Força', split: 'ppf', blocks: [BLOCK], start: { blockId: 'b1', since: '2026-10-05' } }
const plans = (...list: unknown[]) => ({ version: WORKOUT_PLANS_SCHEMA_VERSION, plans: list, activePlanId: 'p1' })

describe('workout storage', () => {
  it('reads back what it saved', () => {
    const storage = memoryStorage({})
    const page = openOn(storage)
    page.saveStore('exercises', [{ id: ids.exercise('e1'), name: 'Supino' }])
    page.saveStore('workoutPlans', expectPresent(parseWorkoutPlans(plans(PLAN))))
    page.saveStore('workoutSessions', expectPresent(parseWorkoutSessions(sessions(SESSION))))
    const { exercises, workoutPlans, workoutSessions } = page.loadAll()
    expect({ exercises, workoutPlans, workoutSessions }).toEqual({ exercises: [{ id: 'e1', name: 'Supino' }], workoutPlans: { plans: [PLAN], activePlanId: 'p1' }, workoutSessions: [SESSION] })
  })

  it('puts a plans document of an older version aside and starts with no plan', () => {
    const { runs: _, ...v4Block } = BLOCK
    const text = JSON.stringify({ version: 4, plans: [{ ...PLAN, blocks: [{ ...v4Block, days: [day('d1', [{ ...ROW, weeks: 10, since: null }]), DAYS[1], DAYS[2]] }] }], activePlanId: 'p1' })
    const storage = memoryStorage({ [STORE_ADDRESS.workoutPlans]: text })
    expect(openOn(storage).loadAll().workoutPlans).toEqual({ plans: [], activePlanId: null })
    const copies = Object.entries(storage.data).filter(([k]) => k.startsWith(`${STORE_ADDRESS.workoutPlans}:unreadable:`))
    expect(copies.map(([, v]) => v)).toEqual([text])
  })

  it('keeps an unreadable sessions document aside before starting empty', () => {
    const text = JSON.stringify({ version: 1, sessions: [{ ...SESSION, notes: 3 }] })
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: text })
    const page = openOn(storage)
    expect(page.loadAll().workoutSessions).toEqual([])
    const copies = Object.entries(storage.data).filter(([k]) => k.startsWith(`${STORE_ADDRESS.workoutSessions}:unreadable:`))
    expect(copies.map(([, v]) => v)).toEqual([text])
  })
})
