import { describe, expect, it } from 'vitest'
import { memoryStoreServer } from '../testing.ts'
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
})
