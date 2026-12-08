import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { readServerCopy } from '../sync.ts'
import { memoryStoreServer } from '../../store-server/memoryStoreServer.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const SESSIONS = STORE_ADDRESS.workoutSessions

describe('readServerCopy', () => {
  it('holds every store the server has, and sends nothing back', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '{"v":"plans"}', rev: 3 }, [SESSIONS]: { doc: '{"v":"sessions"}', rev: 1 } })
    const copy = await readServerCopy(server)
    if (copy.kind !== 'read') throw new Error('expected the server copy')
    expect(copy.storage.getItem(PLANS)).toBe('{"v":"plans"}')
    expect(copy.storage.getItem(SESSIONS)).toBe('{"v":"sessions"}')
    copy.storage.setItem(PLANS, '{"v":"changed"}')
    expect(server.lists).toEqual([{}])
    expect(server.saves).toEqual([])
    expect(server.stores.get(PLANS)).toEqual({ doc: '{"v":"plans"}', rev: 3 })
  })

  it('says the server is unreachable when it does not answer, instead of holding any store', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '{"v":"plans"}', rev: 3 } })
    server.down = true
    expect(await readServerCopy(server)).toEqual({ kind: 'unreachable' })
  })

  it('says broken with the status when the server answers with an error', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '"p"', rev: 1 } })
    server.broken = true
    expect(await readServerCopy(server)).toEqual({ kind: 'broken', status: 500 })
  })
})
