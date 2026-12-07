import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { readServerCopy, startSync, SYNC_TIMINGS } from '../sync.ts'
import { fakeServer } from './syncFixtures.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import { STORE_ADDRESS } from '../../storage/addresses.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const EXERCISES = STORE_ADDRESS.exercises
const EQUIPMENT = STORE_ADDRESS.equipment
const TIMINGS = { ...SYNC_TIMINGS, debounceMs: 10, retryMs: 1000, brokenRetryMs: 5000 }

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

const failing = (status: number) => () => new Response('Internal error', { status })

describe('startSync when the server answers with an error', () => {
  it('says broken, not offline, when the list fetch at the start answers 500, and logs the status once', async () => {
    const server = fakeServer({ [PLANS]: { doc: '"p"', rev: 1 } })
    server.answerList = failing(500)
    const sync = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...TIMINGS })
    expect(sync.status()).toBe('broken')
    await vi.advanceTimersByTimeAsync(5000)
    expect(sync.status()).toBe('broken')
    expect(logged).toEqual([['Sync: the server answered with an error', 500, null]])
  })

  it('asks again at the slower broken pace, and connects once the server answers', async () => {
    const server = fakeServer({ [PLANS]: { doc: '"p"', rev: 1 } })
    server.answerList = failing(500)
    const sync = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...TIMINGS })
    server.answerList = () => null
    await vi.advanceTimersByTimeAsync(1000)
    expect(sync.status()).toBe('broken')
    await vi.advanceTimersByTimeAsync(4000)
    expect(sync.status()).toBe('connected')
  })

  it('says broken for a 4xx or a 409 on the list fetch, and for a list the client cannot read', async () => {
    const server = fakeServer({ [PLANS]: { doc: '"p"', rev: 1 } })
    server.answerList = failing(400)
    expect((await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...TIMINGS })).status()).toBe('broken')
    server.answerList = failing(409)
    expect((await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...TIMINGS })).status()).toBe('broken')
    server.answerList = () => Response.json(['from a newer server'])
    expect((await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...TIMINGS })).status()).toBe('broken')
    expect(logged.map(([label, status]) => [label, status])).toEqual([
      ['Sync: the server answered with an error', 400],
      ['Sync: the server answered with an error', 409],
      ['Sync: the server answered with an error', 200],
    ])
  })

  it('logs once when several stores answer 500 in one send, and again after the server answered', async () => {
    const keys = [EXERCISES, PLANS, EQUIPMENT]
    const server = fakeServer(Object.fromEntries(keys.map((key) => [key, { doc: '"a"', rev: 1 }])))
    const sync = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...TIMINGS, debounceMs: 60_000 })
    server.answerPut = failing(500)
    for (const key of keys) sync.storage.setItem(key, '"b"')
    await sync.flush()
    await sync.flush()
    expect(sync.status()).toBe('broken')
    expect(logged).toHaveLength(1)
    server.answerPut = () => null
    await sync.flush()
    expect(sync.status()).toBe('connected')
    server.answerPut = failing(502)
    sync.storage.setItem(PLANS, '"c"')
    await sync.flush()
    expect(logged.map(([, status]) => status)).toEqual([500, 502])
  })

  it('logs a 500 once under a refused change, whose line stays', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const sync = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...TIMINGS, debounceMs: 60_000 })
    server.answerPut = (key) => (key === PLANS ? new Response(null, { status: 413 }) : new Response(null, { status: 500 }))
    sync.storage.setItem(PLANS, '"q"')
    sync.storage.setItem(EXERCISES, '"b"')
    await sync.flush()
    await sync.flush()
    await sync.flush()
    expect(sync.status()).toBe('refused')
    expect(logged.map(([, status]) => status)).toEqual([500])
  })

  it('shows a conflict over broken', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const sync = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...TIMINGS, debounceMs: 60_000 })
    server.answerPut = (key) => (key === PLANS ? new Response('Internal error', { status: 500 }) : null)
    server.stores.set(EXERCISES, { doc: '"other device"', rev: 2 })
    sync.storage.setItem(PLANS, '"q"')
    await sync.flush()
    expect(sync.status()).toBe('broken')
    sync.storage.setItem(EXERCISES, '"b"')
    await sync.flush()
    expect(sync.status()).toBe('conflict')
  })
})

describe('readServerCopy when the server answers with an error', () => {
  it('says broken with the status, apart from an unreachable server', async () => {
    const server = fakeServer({ [PLANS]: { doc: '"p"', rev: 1 } })
    server.answerList = failing(500)
    expect(await readServerCopy(server.fetch, 1000)).toEqual({ kind: 'broken', status: 500 })
    server.answerList = () => Response.json('not a list')
    expect(await readServerCopy(server.fetch, 1000)).toEqual({ kind: 'broken', status: 200 })
  })
})
