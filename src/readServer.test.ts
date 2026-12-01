import { describe, expect, it } from 'vitest'
import { memoryStorage } from './domain/memoryStorage.ts'
import { readServer } from './sync.ts'
import { fakeServer, hang } from './syncFixtures.ts'

const PLANS = 'workout-tracking:workout-plans'
const EXERCISES = 'workout-tracking:exercises'

describe('readServer', () => {
  it('copies every store the server holds into the storage, and nothing else', async () => {
    const server = fakeServer({ [PLANS]: { doc: '{"v":"server"}', rev: 3 }, [EXERCISES]: { doc: '[]', rev: 1 } })
    const storage = memoryStorage()
    expect(await readServer({ storage, fetch: server.fetch })).toBe(true)
    expect(storage.data).toEqual({ [PLANS]: '{"v":"server"}', [EXERCISES]: '[]' })
    expect(server.pulls).toEqual(['/api/stores'])
  })

  it('says false and leaves the storage empty when the server does not answer', async () => {
    const server = fakeServer({ [PLANS]: { doc: '{"v":"server"}', rev: 3 } })
    server.up = false
    const storage = memoryStorage()
    expect(await readServer({ storage, fetch: server.fetch })).toBe(false)
    expect(await readServer({ storage, fetch: hang, timeoutMs: 1 })).toBe(false)
    expect(storage.data).toEqual({})
  })
})
