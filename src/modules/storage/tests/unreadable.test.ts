import { describe, expect, it, vi } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { openOn } from './pages.ts'
import { newerVersion } from '../../../domain/workoutFixtures.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'
import { EQUIPMENT_SCHEMA_VERSION } from '../../equipment/equipmentDocument.ts'

const copies = (data: Record<string, string>, key: string) => Object.entries(data).filter(([k]) => k.startsWith(`${key}:unreadable:`))

describe('an unreadable stored document', () => {
  it.each([
    ['exercises', STORE_ADDRESS.exercises, JSON.stringify({ version: newerVersion(EXERCISES_SCHEMA_VERSION), exercises: [] })],
    ['workout plans', STORE_ADDRESS.workoutPlans, JSON.stringify({ version: newerVersion(WORKOUT_PLANS_SCHEMA_VERSION), plans: [] })],
    ['workout sessions', STORE_ADDRESS.workoutSessions, JSON.stringify({ version: newerVersion(WORKOUT_SESSIONS_SCHEMA_VERSION), sessions: [] })],
    ['material', STORE_ADDRESS.equipment, JSON.stringify({ version: newerVersion(EQUIPMENT_SCHEMA_VERSION) })],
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

  it('a sessions document with a session that breaks a rule logs the rule once as it loads', () => {
    const session = { id: 's1', date: '2026-10-06', workoutDayId: null, exercises: [{ exerciseId: 'e1', sets: [{ done: true, kg: 10000, reps: 8, rir: null }] }] }
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [session] }) })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    openOn(storage).loadAll()
    expect(log.mock.calls).toEqual([['Storage refused the stored workoutSessions', 'kg are 0 to 9999, or none']])
  })

  it.each([
    ['exercises', STORE_ADDRESS.exercises, JSON.stringify({ version: newerVersion(EXERCISES_SCHEMA_VERSION), exercises: [] }), 'the stored document has a version this app reads'],
    ['workoutPlans', STORE_ADDRESS.workoutPlans, '{nope', 'the stored text is JSON'],
    ['equipment', STORE_ADDRESS.equipment, JSON.stringify({ version: EQUIPMENT_SCHEMA_VERSION, custom: [], gyms: [], activeGymId: null, needs: 7 }), 'the stored document has the stored shape'],
    ['settings', STORE_ADDRESS.settings, JSON.stringify({ version: 1, rest: { main: 7, secondary: 120, isolation: 90, abs: 60 }, sound: true }), 'a rest is a multiple of 15 s from 15 s to 10 min'],
  ])('logs why the %s document was refused once as it loads', (name, key, raw, rule) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    openOn(memoryStorage({ [key]: raw })).loadAll()
    expect(log.mock.calls).toEqual([[`Storage refused the stored ${name}`, rule]])
  })

  it('logs nothing for a retired plans document', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    openOn(memoryStorage({ [STORE_ADDRESS.workoutPlans]: JSON.stringify({ version: 4, plans: [], activePlanId: null }) })).loadAll()
    expect(log).not.toHaveBeenCalled()
  })

  it('preserves a different unreadable text separately', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: '{"version":98}' })
    const page = openOn(storage)
    page.loadAll()
    storage.data[STORE_ADDRESS.exercises] = '{"version":99}'
    page.loadAll()
    expect(copies(storage.data, STORE_ADDRESS.exercises).map(([, v]) => v).sort()).toEqual(['{"version":98}', '{"version":99}'])
  })
})
