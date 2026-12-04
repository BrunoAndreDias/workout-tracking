import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { openOn } from './pages.ts'

const copies = (data: Record<string, string>, key: string) =>
  Object.entries(data)
    .filter(([k]) => k.startsWith(`${key}:migrated:`))
    .map(([, v]) => v)

const SESSIONS_V1 = JSON.stringify({
  version: 1,
  sessions: [{ id: 's1', date: '2026-10-05', workoutDayId: null, exercises: [], notes: 'Bom treino' }],
})
const WORKOUT_PLANS_V1 = JSON.stringify({
  version: 1,
  plans: [{ id: 'wp1', name: 'Força', days: ['wd1', 'wd2', 'wd3'].map((id) => ({ id, name: id, exercises: [{ exerciseId: 'x1', sets: 3, reps: { min: 8, max: 12 } }] })) }],
  activePlanId: 'wp1',
})
const WORKOUT_PLANS_V2 = JSON.stringify({
  version: 2,
  plans: [{ id: 'wp1', name: 'Cinco dias', blocks: [{ id: 'b1', name: 'Bloco A', weeks: 1, rir: [null], days: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, name: id, exercises: [] })) }], start: null }],
  activePlanId: 'wp1',
})

const WORKOUT_PLANS_V3 = JSON.stringify({
  version: 3,
  plans: [{ id: 'wp1', name: 'Força', split: 'ppf', blocks: [{ id: 'b1', name: 'Bloco A', weeks: 2, rir: [{ min: 4, max: 5 }, null], days: ['a', 'b', 'c'].map((id) => ({ id, name: id, exercises: [] })) }], start: null }],
  activePlanId: 'wp1',
})

describe('a stored document of an older version', () => {
  it('keeps the version 1 workout plans aside before the plans with a split are saved over them', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.workoutPlans]: WORKOUT_PLANS_V1 })
    const page = openOn(storage)
    page.saveStore('workoutPlans', page.loadAll().workoutPlans)
    expect(copies(storage.data, STORE_ADDRESS.workoutPlans)).toEqual([WORKOUT_PLANS_V1])
    const saved = JSON.parse(storage.data[STORE_ADDRESS.workoutPlans])
    expect(saved.version).toBe(4)
    expect(saved.plans[0].split).toBe('ppf')
    expect(saved.plans[0].blocks.map((b: { id: string; name: string; days: { id: string }[] }) => [b.id, b.name, b.days[0].id])).toEqual([['wp1-b1', 'Bloco A', 'wd1']])
  })

  it('keeps a version 2 plan that fits no split aside before the plans without it are saved over them', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.workoutPlans]: WORKOUT_PLANS_V2 })
    const page = openOn(storage)
    page.saveStore('workoutPlans', page.loadAll().workoutPlans)
    expect(copies(storage.data, STORE_ADDRESS.workoutPlans)).toEqual([WORKOUT_PLANS_V2])
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutPlans])).toEqual({ version: 4, plans: [], activePlanId: null })
  })

  it('keeps the version 3 plans aside before the blocks without their RIR per week are saved over them', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.workoutPlans]: WORKOUT_PLANS_V3 })
    const page = openOn(storage)
    page.saveStore('workoutPlans', page.loadAll().workoutPlans)
    expect(copies(storage.data, STORE_ADDRESS.workoutPlans)).toEqual([WORKOUT_PLANS_V3])
    const saved = JSON.parse(storage.data[STORE_ADDRESS.workoutPlans])
    expect([saved.version, saved.plans[0].blocks[0]]).toEqual([4, { id: 'b1', name: 'Bloco A', weeks: 2, light: false, days: ['a', 'b', 'c'].map((id) => ({ id, name: id, exercises: [] })) }])
  })

  it('keeps the version 1 sessions aside before the converted sessions are saved over them', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: SESSIONS_V1 })
    const page = openOn(storage)
    page.saveStore('workoutSessions', page.loadAll().workoutSessions)
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions)).toEqual([SESSIONS_V1])
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions]).version).toBe(4)
  })

  it('keeps one copy when this build starts again after converting', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: SESSIONS_V1 })
    const page = openOn(storage)
    page.saveStore('workoutSessions', page.loadAll().workoutSessions)
    page.saveStore('workoutSessions', page.loadAll().workoutSessions)
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions)).toEqual([SESSIONS_V1])
  })

  it('keeps both version 1 texts when an older device writes its sessions after this build converted them', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: SESSIONS_V1 })
    const page = openOn(storage)
    page.saveStore('workoutSessions', page.loadAll().workoutSessions)
    const olderDevice = JSON.stringify({ version: 1, sessions: [] })
    storage.data[STORE_ADDRESS.workoutSessions] = olderDevice
    page.loadAll()
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions).sort()).toEqual([SESSIONS_V1, olderDevice].sort())
  })

  it('keeps nothing for a current document or a store with no older version', () => {
    const storage = memoryStorage({
      [STORE_ADDRESS.workoutSessions]: JSON.stringify({ version: 4, sessions: [] }),
      [STORE_ADDRESS.exercises]: '{"version":1,"exercises":[]}',
    })
    const page = openOn(storage)
    page.loadAll()
    page.loadAll()
    expect(Object.keys(storage.data).sort()).toEqual([STORE_ADDRESS.workoutSessions, STORE_ADDRESS.exercises].sort())
  })
})
