import { afterEach, describe, expect, it, vi } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { failingStorage, saveStore } from '../testing.ts'
import { parseBackup } from '../session.ts'
import { openOn } from './pages.ts'
import { SUPINO_EXERCISE, workout } from './backupFixtures.ts'
import { REMO, SUPINO } from '../../../domain/workoutFixtures.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'

const EXERCISES = JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: [SUPINO_EXERCISE] })
const SESSIONS = JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [workout('ws-1', SUPINO), workout('ws-2', REMO)] })
const copies = (data: Record<string, string>, key: string) => Object.entries(data).filter(([k]) => k.startsWith(`${key}:unreadable:`)).map(([, v]) => v)

afterEach(() => void vi.restoreAllMocks())

describe('a stored reference to an Exercise the exercises store does not hold', () => {
  it('keeps the sessions text aside and in place, and logs the miss', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: EXERCISES, [STORE_ADDRESS.workoutSessions]: SESSIONS })
    openOn(storage).loadAll()
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions)).toEqual([SESSIONS])
    expect(storage.data[STORE_ADDRESS.workoutSessions]).toBe(SESSIONS)
    expect(log).toHaveBeenCalledWith('Unknown Exercise in the stored workoutSessions', REMO)
  })

  it('names the sessions unread, copies nothing and never saves them, when the exercises could not be read', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const storage = failingStorage({ [STORE_ADDRESS.exercises]: EXERCISES, [STORE_ADDRESS.workoutSessions]: SESSIONS })
    const error = storage.failRead(STORE_ADDRESS.exercises, 'always')
    const page = openOn(storage)
    page.loadAll()
    expect(page.unreadStores()).toEqual([STORE_ADDRESS.exercises, STORE_ADDRESS.workoutSessions])
    expect(log.mock.calls).toEqual([[`Reading ${STORE_ADDRESS.exercises} failed`, error]])
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions)).toEqual([])
    expect(saveStore(page, 'workoutSessions', [])).toBe(false)
    expect(storage.data[STORE_ADDRESS.workoutSessions]).toBe(SESSIONS)
  })

  it('refuses a Backup whose sessions name one', () => {
    const backup = { app: 'workout-tracking', version: 1, stores: { exercises: JSON.parse(EXERCISES), workoutSessions: JSON.parse(SESSIONS) } }
    expect(parseBackup(backup)).toEqual({ ok: false, error: 'A cópia de segurança está danificada: os dados de treinos não são válidos. Não foi alterado nada.' })
  })
})
