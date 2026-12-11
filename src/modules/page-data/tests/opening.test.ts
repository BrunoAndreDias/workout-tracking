import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../../storage/addresses.ts'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { storedSessions } from '../../../domain/workoutFixtures.ts'
import { CASA } from '../../../domain/workoutFixtures.ts'
import { BENCH, openPage, P1, PLANS_DOC, serverWithData, SETTINGS_DOC } from './fakeBrowser.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { memoryStoreServer } from '../../store-server/memoryStoreServer.ts'

afterEach(() => vi.restoreAllMocks())

describe('opening Page Data', () => {
  it('is synced in a browser with storage, takes the server copy and allows every change', async () => {
    const storage = memoryStorage({})
    const page = await openPage(storage, serverWithData())
    expect(page.access.kind).toBe('synced')
    expect(page.allows).toEqual({ change: true, export: true, import: true })
    expect(page.current().workouts.activePlanId).toBe(P1)
    expect(page.current().equipment.activeGymId).toBe(CASA)
    expect(page.current().settings.rest.main).toBe(240)
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBe(PLANS_DOC)
    expect(storage.data[STORE_ADDRESS.settings]).toBe(SETTINGS_DOC)
  })

  it('is read-only on the server copy when the browser blocks its storage', async () => {
    const server = serverWithData()
    const page = await openPage(null, server)
    expect(page.access.kind).toBe('readOnly')
    expect(page.allows).toEqual({ change: false, export: true, import: false })
    expect(page.current().workouts.plans).toHaveLength(2)
    expect(server.saves).toEqual([])
  })

  it('holds nothing when the browser blocks its storage and the server does not answer', async () => {
    const server = serverWithData()
    server.down = true
    const page = await openPage(null, server)
    expect(page.access.kind).toBe('serverDown')
    expect(page.allows).toEqual({ change: false, export: false, import: false })
    expect(page.current().workouts.plans).toEqual([])
  })

  it('holds nothing, and says so apart from an outage, when the server answers with an error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const server = serverWithData()
    server.broken = true
    const page = await openPage(null, server)
    expect(page.access.kind).toBe('serverBroken')
    expect(page.allows).toEqual({ change: false, export: false, import: false })
    expect(page.current().workouts.plans).toEqual([])
  })

  it('reads back the Rest this browser was running before the reload', async () => {
    const endsAt = Date.UTC(2026, 9, 6, 18, 3)
    const rest = { sessionId: ids.session('s-later'), exerciseId: BENCH, setIndex: 1, startedAt: endsAt - 180_000, endsAt, total: 180_000 }
    const storage = memoryStorage({ [DEVICE_ADDRESS.rest]: JSON.stringify({ version: 1, rest }) })
    const page = await openPage(storage, serverWithData())
    expect(page.rest.restore(endsAt - 60_000)).toEqual(rest)
  })

  it('writes no Store in a fresh browser until something changes', async () => {
    const storage = memoryStorage({})
    const server = memoryStoreServer({})
    await openPage(storage, server)
    expect(Object.keys(storage.data).filter((key) => Object.values(STORE_ADDRESS).some((address) => key.startsWith(address)))).toEqual([])
    expect(server.saves).toEqual([])
  })

  it('rewrites a Store of an older version once, keeping its old text aside', async () => {
    const v1 = JSON.stringify({ version: 1, sessions: [{ id: 's1', date: '2026-10-05', workoutDayId: null, exercises: [], notes: 'Bom treino' }] })
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: v1 })
    const server = memoryStoreServer({})
    await openPage(storage, server)
    const rewritten = storage.data[STORE_ADDRESS.workoutSessions]
    expect(JSON.parse(rewritten).version).toBe(storedSessions([]).version)
    await openPage(storage, server)
    expect(storage.data[STORE_ADDRESS.workoutSessions]).toBe(rewritten)
    const copies = Object.entries(storage.data).filter(([key]) => key.startsWith(`${STORE_ADDRESS.workoutSessions}:migrated:`))
    expect(copies.map(([, text]) => text)).toEqual([v1])
  })
})
