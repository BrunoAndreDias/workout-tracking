import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { readServerCopy } from '../sync.ts'
import { hang } from '../../../requestFixtures.ts'
import { fakeServer } from './syncFixtures.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const SESSIONS = STORE_ADDRESS.workoutSessions

describe('readServerCopy', () => {
  it('holds every store the server has, and sends nothing back', async () => {
    const server = fakeServer({ [PLANS]: { doc: '{"v":"plans"}', rev: 3 }, [SESSIONS]: { doc: '{"v":"sessions"}', rev: 1 } })
    const copy = await readServerCopy(server.fetch, 1000)
    if (copy.kind !== 'read') throw new Error('expected the server copy')
    expect(copy.storage.getItem(PLANS)).toBe('{"v":"plans"}')
    expect(copy.storage.getItem(SESSIONS)).toBe('{"v":"sessions"}')
    copy.storage.setItem(PLANS, '{"v":"changed"}')
    expect(server.pulls).toEqual(['/api/stores'])
    expect(server.stores.get(PLANS)).toEqual({ doc: '{"v":"plans"}', rev: 3 })
  })

  it('says the server is unreachable when it does not answer, or not in time, instead of holding any store', async () => {
    const server = fakeServer({ [PLANS]: { doc: '{"v":"plans"}', rev: 3 } })
    server.up = false
    expect(await readServerCopy(server.fetch, 1000)).toEqual({ kind: 'unreachable' })
    expect(await readServerCopy(hang, 10)).toEqual({ kind: 'unreachable' })
  })
})
