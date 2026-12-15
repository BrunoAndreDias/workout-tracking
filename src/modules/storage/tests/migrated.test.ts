import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { openOn } from './pages.ts'
import { storedSessions } from '../../workout-session/testing.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'
import { saveStore } from '../testing.ts'

const copies = (data: Record<string, string>, key: string) =>
  Object.entries(data)
    .filter(([k]) => k.startsWith(`${key}:migrated:`))
    .map(([, v]) => v)

const SESSIONS_V1 = JSON.stringify({
  version: 1,
  sessions: [{ id: 's1', date: '2026-10-05', workoutDayId: null, exercises: [], notes: 'Bom treino' }],
})
describe('a stored document of an older version', () => {
  it('keeps the version 1 sessions aside before the converted sessions are saved over them', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: SESSIONS_V1 })
    const page = openOn(storage)
    saveStore(page, 'workoutSessions', page.loadAll().workoutSessions)
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions)).toEqual([SESSIONS_V1])
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions]).version).toBe(WORKOUT_SESSIONS_SCHEMA_VERSION)
  })

  it('keeps one copy when this build starts again after converting', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: SESSIONS_V1 })
    const page = openOn(storage)
    saveStore(page, 'workoutSessions', page.loadAll().workoutSessions)
    saveStore(page, 'workoutSessions', page.loadAll().workoutSessions)
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions)).toEqual([SESSIONS_V1])
  })

  it('keeps both version 1 texts when an older device writes its sessions after this build converted them', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: SESSIONS_V1 })
    const page = openOn(storage)
    saveStore(page, 'workoutSessions', page.loadAll().workoutSessions)
    const olderDevice = JSON.stringify({ version: 1, sessions: [] })
    storage.data[STORE_ADDRESS.workoutSessions] = olderDevice
    page.loadAll()
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions).sort()).toEqual([SESSIONS_V1, olderDevice].sort())
  })

  it('keeps nothing for a current document or a store with no older version', () => {
    const storage = memoryStorage({
      [STORE_ADDRESS.workoutSessions]: JSON.stringify(storedSessions([])),
      [STORE_ADDRESS.exercises]: `{"version":${EXERCISES_SCHEMA_VERSION},"exercises":[]}`,
    })
    const page = openOn(storage)
    page.loadAll()
    page.loadAll()
    expect(Object.keys(storage.data).sort()).toEqual([STORE_ADDRESS.workoutSessions, STORE_ADDRESS.exercises].sort())
  })
})
