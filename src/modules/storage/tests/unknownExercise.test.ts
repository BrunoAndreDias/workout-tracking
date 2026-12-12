import { afterEach, describe, expect, it, vi } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { failingStorage } from '../testing.ts'
import { parseBackup } from '../session.ts'
import { openOn } from './pages.ts'
import { PEITO, SUPINO_EXERCISE, workout } from './backupFixtures.ts'
import { REMO, SUPINO } from '../../../domain/workoutFixtures.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'

const EXERCISES = JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: [SUPINO_EXERCISE] })
const SESSIONS = JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [workout('ws-1', SUPINO), workout('ws-2', REMO)] })
const PLAN_ON_REMO: unknown = JSON.parse(JSON.stringify(PEITO).replaceAll(SUPINO, REMO))
const PLANS = JSON.stringify({ version: WORKOUT_PLANS_SCHEMA_VERSION, plans: [PLAN_ON_REMO], activePlanId: PEITO.id })
const copies = (data: Record<string, string>, key: string) => Object.entries(data).filter(([k]) => k.startsWith(`${key}:unreadable:`)).map(([, v]) => v)

afterEach(() => void vi.restoreAllMocks())

describe('a stored reference to an Exercise the exercises store does not hold', () => {
  it('loads the sessions as unreadable: none shown, the text kept aside and left in place, and the miss logged', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: EXERCISES, [STORE_ADDRESS.workoutSessions]: SESSIONS })
    const data = openOn(storage).loadAll()
    expect(data.workoutSessions).toEqual([])
    expect(data.exercises).toEqual([SUPINO_EXERCISE])
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions)).toEqual([SESSIONS])
    expect(storage.data[STORE_ADDRESS.workoutSessions]).toBe(SESSIONS)
    expect(log).toHaveBeenCalledWith('Unknown Exercise in the stored workoutSessions', REMO)
  })

  it('loads the Workout Plans as unreadable when a plan names one, the sessions still read', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const sessions = JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [workout('ws-1', SUPINO)] })
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: EXERCISES, [STORE_ADDRESS.workoutPlans]: PLANS, [STORE_ADDRESS.workoutSessions]: sessions })
    const data = openOn(storage).loadAll()
    expect(data.workoutPlans).toEqual({ plans: [], activePlanId: null })
    expect(data.workoutSessions).toEqual([workout('ws-1', SUPINO)])
    expect(copies(storage.data, STORE_ADDRESS.workoutPlans)).toEqual([PLANS])
  })

  it('leaves the sessions unread, not copied, when the exercises could not be read', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const storage = failingStorage({ [STORE_ADDRESS.exercises]: EXERCISES, [STORE_ADDRESS.workoutSessions]: SESSIONS })
    storage.failRead(STORE_ADDRESS.exercises, 'always')
    const page = openOn(storage)
    expect(page.loadAll().workoutSessions).toEqual([])
    expect(page.unreadStores()).toEqual([STORE_ADDRESS.exercises, STORE_ADDRESS.workoutSessions])
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions)).toEqual([])
    expect(page.saveStore('workoutSessions', [])).toBe(false)
    expect(storage.data[STORE_ADDRESS.workoutSessions]).toBe(SESSIONS)
  })

  it('does not save an older sessions document that names one over its stored text', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const v3 = JSON.stringify({ version: 3, sessions: [workout('ws-1', REMO)] })
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: EXERCISES, [STORE_ADDRESS.workoutSessions]: v3 })
    const page = openOn(storage)
    const opened = page.openAll()
    expect(opened.migrated).toEqual([])
    page.saveMigrated(opened)
    expect(storage.data[STORE_ADDRESS.workoutSessions]).toBe(v3)
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions)).toEqual([v3])
  })

  it('puts the sessions aside too when the exercises text itself cannot be read', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: '{not json', [STORE_ADDRESS.workoutSessions]: SESSIONS })
    const page = openOn(storage)
    expect(page.loadAll().workoutSessions).toEqual([])
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions)).toEqual([SESSIONS])
    expect(storage.data[STORE_ADDRESS.workoutSessions]).toBe(SESSIONS)
  })

  it('refuses a Backup whose sessions name one', () => {
    const backup = { app: 'workout-tracking', version: 1, stores: { exercises: JSON.parse(EXERCISES), workoutSessions: JSON.parse(SESSIONS) } }
    expect(parseBackup(backup)).toEqual({ ok: false, error: 'A cópia de segurança está danificada: os dados de treinos não são válidos. Não foi alterado nada.' })
  })
})
