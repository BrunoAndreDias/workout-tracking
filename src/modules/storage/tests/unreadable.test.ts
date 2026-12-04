import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { openOn } from './pages.ts'

const copies = (data: Record<string, string>, key: string) => Object.entries(data).filter(([k]) => k.startsWith(`${key}:unreadable:`))

describe('an unreadable stored document', () => {
  it.each([
    ['exercises', STORE_ADDRESS.exercises, '{"version":99,"exercises":[]}'],
    ['workout plans', STORE_ADDRESS.workoutPlans, '{"version":99,"plans":[]}'],
    ['workout sessions', STORE_ADDRESS.workoutSessions, '{"version":99,"sessions":[]}'],
    ['material', STORE_ADDRESS.equipment, '{"version":99}'],
    ['workout sessions, corrupt JSON', STORE_ADDRESS.workoutSessions, '{nope'],
  ])('is preserved under an unreadable key for %s, once across reloads', (_label, key, raw) => {
    const storage = memoryStorage({ [key]: raw })
    const page = openOn(storage)
    page.loadAll()
    const [[copyKey, copy]] = copies(storage.data, key)
    expect(copy).toBe(raw)
    expect(copyKey).toMatch(/^.+:unreadable:\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
    page.loadAll()
    expect(copies(storage.data, key)).toHaveLength(1)
    expect(storage.data[key]).toBe(raw)
  })

  it('a v99 sessions document loads as no sessions and its raw text survives', () => {
    const raw = JSON.stringify({ version: 99, sessions: [{ id: 'a' }] })
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: raw })
    const page = openOn(storage)
    expect(page.loadAll().workoutSessions).toEqual([])
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions).map(([, v]) => v)).toEqual([raw])
  })

  it('preserves a different unreadable text separately', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: '{"version":98}' })
    const page = openOn(storage)
    page.loadAll()
    storage.data[STORE_ADDRESS.exercises] = '{"version":99}'
    page.loadAll()
    expect(copies(storage.data, STORE_ADDRESS.exercises).map(([, v]) => v).sort()).toEqual(['{"version":98}', '{"version":99}'])
  })

  it('preserves nothing for a missing or valid document', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: '{"version":1,"exercises":[]}' })
    const page = openOn(storage)
    page.loadAll()
    page.loadAll()
    expect(Object.keys(storage.data)).toEqual([STORE_ADDRESS.exercises])
  })
})
