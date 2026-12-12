import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { startSync, SYNC_TIMINGS } from '../sync.ts'
import { memoryStoreServer } from '../../store-server/testing.ts'
import type { MemoryStoreServer } from '../../store-server/testing.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import { STORE_ADDRESS } from '../../storage/addresses.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const EXERCISES = STORE_ADDRESS.exercises
const EQUIPMENT = STORE_ADDRESS.equipment
const TIMINGS = { ...SYNC_TIMINGS, debounceMs: 10, retryMs: 1000, brokenRetryMs: 5000 }
const PACE = { offline: TIMINGS.retryMs, broken: TIMINGS.brokenRetryMs } as const

let logged: unknown[][]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  logged = []
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void logged.push(args))
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

const fault = (server: MemoryStoreServer, kind: 'offline' | 'broken', on: boolean) => {
  if (kind === 'offline') server.down = on
  else if (on) server.brokenStores.add(EXERCISES)
  else server.brokenStores.delete(EXERCISES)
}

async function started(server: MemoryStoreServer) {
  const sync = await startSync({ storage: memoryStorage({}), warning: createStorageWarning(), server, ...TIMINGS })
  const seen: string[] = []
  sync.subscribe(() => seen.push(sync.status()))
  return { sync, seen }
}

describe('sync status', () => {
  it.each(['offline', 'broken'] as const)('tells listeners once while %s repeats on each retry, and once more when it connects', async (kind) => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const { sync, seen } = await started(server)
    fault(server, kind, true)
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    await vi.advanceTimersByTimeAsync(PACE[kind] * 3)
    expect(seen).toEqual([kind])
    fault(server, kind, false)
    await vi.advanceTimersByTimeAsync(PACE[kind])
    expect(seen).toEqual([kind, 'connected'])
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
  })

  it('moves from broken to offline and then retries at the offline pace', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const { sync, seen } = await started(server)
    server.brokenStores.add(EXERCISES)
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    server.brokenStores.clear()
    server.down = true
    await sync.flush()
    expect(sync.status()).toBe('offline')
    server.down = false
    await vi.advanceTimersByTimeAsync(TIMINGS.retryMs)
    expect(seen).toEqual(['broken', 'offline', 'connected'])
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
  })

  it('moves from offline to broken and then retries only at the slower broken pace', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const { sync, seen } = await started(server)
    server.down = true
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    server.down = false
    server.brokenStores.add(EXERCISES)
    await vi.advanceTimersByTimeAsync(TIMINGS.retryMs)
    expect(sync.status()).toBe('broken')
    const sent = server.saves.length
    await vi.advanceTimersByTimeAsync(TIMINGS.brokenRetryMs - 1)
    expect(server.saves).toHaveLength(sent)
    server.brokenStores.clear()
    await vi.advanceTimersByTimeAsync(1)
    expect(seen).toEqual(['offline', 'broken', 'connected'])
    expect(server.saves).toHaveLength(sent + 1)
  })

  it.each(['offline', 'broken'] as const)('stops the %s retry once a later send is refused', async (kind) => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const { sync, seen } = await started(server)
    fault(server, kind, true)
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    server.down = false
    server.brokenStores.add(EXERCISES)
    server.refused.add(PLANS)
    sync.storage.setItem(PLANS, '"q"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    expect(seen).toEqual([kind, 'refused'])
    const sent = server.saves.length
    const listed = server.lists.length
    await vi.advanceTimersByTimeAsync(TIMINGS.brokenRetryMs * 3)
    expect(server.saves).toHaveLength(sent)
    expect(server.lists).toHaveLength(listed)
  })

  it('moves from refused to failed when a later send throws, and arms no retry', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const { sync, seen } = await started(server)
    server.refused.add(PLANS)
    sync.storage.setItem(PLANS, '"q"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    const error = server.throwOnNextSave(EXERCISES)
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    expect(seen).toEqual(['refused', 'failed'])
    expect(logged).toEqual([['Sync failed', error]])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('stays failed over a later refused or broken send, and does not retry the broken one', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 }, [EQUIPMENT]: { doc: '"e"', rev: 1 } })
    const { sync, seen } = await started(server)
    server.throwOnNextSave(EXERCISES)
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    server.refused.add(PLANS)
    sync.storage.setItem(PLANS, '"q"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    server.brokenStores.add(EQUIPMENT)
    sync.storage.setItem(EQUIPMENT, '"f"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    const sent = server.saves.length
    await vi.advanceTimersByTimeAsync(TIMINGS.brokenRetryMs * 3)
    expect(seen).toEqual(['failed'])
    expect(server.saves).toHaveLength(sent)
  })

  it('stays conflict over a later success, offline, broken, failed or refused send, and never retries', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const { sync, seen } = await started(server)
    server.saveAsAnotherDevice(EXERCISES, '"other device"')
    sync.storage.setItem(EXERCISES, '"here"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    expect(sync.status()).toBe('conflict')
    const send = async (doc: string, setFault: () => void) => {
      setFault()
      sync.storage.setItem(PLANS, doc)
      await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
      expect(sync.status()).toBe('conflict')
      expect(vi.getTimerCount()).toBe(0)
    }
    await send('"ok"', () => undefined)
    expect(server.stores.get(PLANS)).toEqual({ doc: '"ok"', rev: 2 })
    await send('"offline"', () => (server.down = true))
    server.down = false
    await send('"broken"', () => server.brokenStores.add(PLANS))
    await vi.advanceTimersByTimeAsync(TIMINGS.brokenRetryMs * 3)
    server.brokenStores.clear()
    await send('"failed"', () => server.throwOnNextSave(PLANS))
    await send('"refused"', () => server.refused.add(PLANS))
    await vi.advanceTimersByTimeAsync(TIMINGS.brokenRetryMs * 3)
    expect(seen).toEqual(['conflict'])
    expect(server.saves).toEqual([EXERCISES, PLANS, PLANS, PLANS, PLANS])
  })
})
