import { describe, expect, it } from 'vitest'
import { readServerCopy } from './sync.ts'
import { fakeServer, hang } from './syncFixtures.ts'

const PLANS = 'workout-tracking:workout-plans'
const SESSIONS = 'workout-tracking:workout-sessions'

describe('readServerCopy', () => {
  it('holds every store the server has, and sends nothing back', async () => {
    const server = fakeServer({ [PLANS]: { doc: '{"v":"plans"}', rev: 3 }, [SESSIONS]: { doc: '{"v":"sessions"}', rev: 1 } })
    const storage = await readServerCopy(server.fetch, 1000)
    expect(storage.getItem(PLANS)).toBe('{"v":"plans"}')
    expect(storage.getItem(SESSIONS)).toBe('{"v":"sessions"}')
    storage.setItem(PLANS, '{"v":"changed"}')
    expect(server.pulls).toEqual(['/api/stores'])
    expect(server.stores.get(PLANS)).toEqual({ doc: '{"v":"plans"}', rev: 3 })
  })

  it('is empty when the server does not answer', async () => {
    const server = fakeServer({ [PLANS]: { doc: '{"v":"plans"}', rev: 3 } })
    server.up = false
    expect((await readServerCopy(server.fetch, 1000)).length).toBe(0)
    expect((await readServerCopy(hang, 10)).length).toBe(0)
  })
})
