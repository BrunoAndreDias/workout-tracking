import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { createStorageSession } from '../../storage/session.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import { B, P, TODAY } from '../../../domain/workoutFixtures.ts'
import { NO_PLANS, plansAfter } from '../../workout-plan/plansAfter.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'
import { startSync, SYNC_TIMINGS } from '../sync.ts'
import { memoryStoreServer } from '../../store-server/testing.ts'
import { saveStore } from '../../storage/testing.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const V4_PLANS = JSON.stringify({
  version: 4,
  plans: [{ id: 'p4', name: 'Antigo', split: 'ppf', blocks: [{ id: 'b4', name: 'Bloco A', weeks: 6, light: false, days: ['d1', 'd2', 'd3'].map((id) => ({ id, name: id, exercises: [] })) }], start: null }],
  activePlanId: 'p4',
})
const V5 = plansAfter([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ulf', today: TODAY }], NO_PLANS)
const V5_STATE = { plans: V5.plans, activePlanId: V5.activePlanId }
const asideAs = (storage: { data: Record<string, string> }, kind: 'unreadable' | 'unsynced') =>
  Object.entries(storage.data)
    .filter(([k]) => k.startsWith(`${PLANS}:${kind}:`))
    .map(([, v]) => v)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.setSystemTime(new Date('2026-10-06T08:00:00.000Z'))
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('Workout Plans at version 5 and a copy still on version 4', () => {
  it('a version 5 browser that starts after the server holds version 4 plans keeps them aside, starts with no plan, and replaces the server copy only once it saves a plan', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: V4_PLANS, rev: 3 } })
    const storage = memoryStorage({})
    const warning = createStorageWarning()
    const sync = await startSync({ storage, warning, server, ...SYNC_TIMINGS, debounceMs: 10 })
    const page = createStorageSession(sync.storage, warning)
    expect(page.loadAll().workoutPlans).toEqual({ plans: [], activePlanId: null })
    expect(asideAs(storage, 'unreadable')).toEqual([V4_PLANS])
    await sync.flush()
    expect(server.stores.get(PLANS)).toEqual({ doc: V4_PLANS, rev: 3 })
    saveStore(page, 'workoutPlans', V5_STATE)
    await sync.flush()
    expect(JSON.parse(server.stores.get(PLANS)?.doc ?? 'null')).toMatchObject({ version: WORKOUT_PLANS_SCHEMA_VERSION })
    expect(sync.status()).toBe('connected')
  })

  it('a browser holding version 4 plans that starts after a version 5 browser synced keeps its own copy aside and reads the version 5 plans', async () => {
    const server = memoryStoreServer({})
    const first = memoryStorage({})
    const firstWarning = createStorageWarning()
    const firstSync = await startSync({ storage: first, warning: firstWarning, server, ...SYNC_TIMINGS, debounceMs: 10 })
    const firstPage = createStorageSession(firstSync.storage, firstWarning)
    saveStore(firstPage, 'exercises', V5.exercises)
    saveStore(firstPage, 'workoutPlans', V5_STATE)
    await firstSync.flush()
    const later = memoryStorage({ [PLANS]: V4_PLANS })
    const warning = createStorageWarning()
    const sync = await startSync({ storage: later, warning, server, ...SYNC_TIMINGS, debounceMs: 10 })
    expect(createStorageSession(sync.storage, warning).loadAll().workoutPlans).toEqual(V5_STATE)
    expect(asideAs(later, 'unsynced')).toEqual([V4_PLANS])
  })
})
