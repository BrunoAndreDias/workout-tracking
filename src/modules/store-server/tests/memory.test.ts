import { describe, expect, it } from 'vitest'
import { memoryStoreServer } from '../memoryStoreServer.ts'
import { STORE_ADDRESS } from '../../storage/addresses.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const EXERCISES = STORE_ADDRESS.exercises

describe('the in-memory Store server', () => {
  it('writes, lists, and leaves out the doc of a store held at its rev', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '{"p":1}', rev: 3 } })
    expect(await server.save(EXERCISES, '{"e":1}', null)).toEqual({ kind: 'ok', rev: 1 })
    expect(await server.list({ [PLANS]: 3 })).toEqual({ kind: 'ok', stores: { [PLANS]: { kind: 'unchanged', rev: 3 }, [EXERCISES]: { kind: 'doc', doc: '{"e":1}', rev: 1 } } })
    expect(Object.fromEntries(server.stores)).toEqual({ [PLANS]: { doc: '{"p":1}', rev: 3 }, [EXERCISES]: { doc: '{"e":1}', rev: 1 } })
  })

  it('answers a stale base rev with a conflict, a resend of the current doc with its rev, and a doc that is not JSON as refused', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '{"p":1}', rev: 1 } })
    expect(await server.save(PLANS, '{"p":2}', 1)).toEqual({ kind: 'ok', rev: 2 })
    expect(await server.save(PLANS, '{"p":3}', 1)).toEqual({ kind: 'conflict' })
    expect(await server.save(PLANS, '{"p":2}', 1)).toEqual({ kind: 'ok', rev: 2 })
    expect(await server.save(PLANS, 'not json', 2)).toEqual({ kind: 'refused' })
    expect(server.stores.get(PLANS)).toEqual({ doc: '{"p":2}', rev: 2 })
  })

  it('records the revs held at each list and the store of each save', async () => {
    const server = memoryStoreServer({})
    await server.list({})
    await server.save(PLANS, '{}', null)
    await server.list({ [PLANS]: 1 })
    expect(server.lists).toEqual([{}, { [PLANS]: 1 }])
    expect(server.saves).toEqual([PLANS])
  })

  it('is offline while down, and records nothing', async () => {
    const server = memoryStoreServer({})
    server.down = true
    expect(await server.list({})).toEqual({ kind: 'offline' })
    expect(await server.save(PLANS, '{}', null)).toEqual({ kind: 'offline' })
    expect([server.lists, server.saves, server.stores.size]).toEqual([[], [], 0])
  })

  it('answers every list and save as a server error while broken, or only the saves of a broken store', async () => {
    const server = memoryStoreServer({})
    server.broken = true
    expect(await server.list({})).toEqual({ kind: 'broken', status: 500, body: null })
    expect(await server.save(PLANS, '{}', null)).toEqual({ kind: 'broken', status: 500, body: null })
    server.broken = false
    server.brokenStores.add(PLANS)
    expect(await server.save(PLANS, '{}', null)).toEqual({ kind: 'broken', status: 500, body: null })
    expect(await server.save(EXERCISES, '{}', null)).toEqual({ kind: 'ok', rev: 1 })
  })

  it('refuses the saves of a refused store and keeps the others', async () => {
    const server = memoryStoreServer({})
    server.refused.add(PLANS)
    expect(await server.save(PLANS, '{}', null)).toEqual({ kind: 'refused' })
    expect(await server.save(EXERCISES, '{}', null)).toEqual({ kind: 'ok', rev: 1 })
    expect(server.saves).toEqual([PLANS, EXERCISES])
  })

  it('throws once on the next list, and on the next save of one store', async () => {
    const server = memoryStoreServer({})
    const listError = server.throwOnNextList()
    await expect(server.list({})).rejects.toBe(listError)
    expect((await server.list({})).kind).toBe('ok')
    const saveError = server.throwOnNextSave(PLANS)
    expect(await server.save(EXERCISES, '{}', null)).toEqual({ kind: 'ok', rev: 1 })
    await expect(server.save(PLANS, '{}', null)).rejects.toBe(saveError)
    expect(await server.save(PLANS, '{}', null)).toEqual({ kind: 'ok', rev: 1 })
  })
})

describe('a save by another device', () => {
  it('writes the next rev over whatever the server holds, even while down to this device, and is not recorded', () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '{"p":1}', rev: 4 } })
    server.down = true
    server.saveAsAnotherDevice(PLANS, '{"p":2}')
    server.saveAsAnotherDevice(EXERCISES, '{"e":1}')
    expect(Object.fromEntries(server.stores)).toEqual({ [PLANS]: { doc: '{"p":2}', rev: 5 }, [EXERCISES]: { doc: '{"e":1}', rev: 1 } })
    expect(server.saves).toEqual([])
  })
})
