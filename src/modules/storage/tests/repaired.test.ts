import { describe, expect, it } from 'vitest'
import { DEFAULT_PROGRESSION } from '../../../domain/progression.ts'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { openOn, storedExercises } from './pages.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { EQUIPMENT_SCHEMA_VERSION } from '../../equipment/equipmentDocument.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'
import { SETTINGS_SCHEMA_VERSION } from '../../settings/settings.ts'
import { saveStore } from '../testing.ts'

const copies = (data: Record<string, string>, key: string) =>
  Object.entries(data)
    .filter(([k]) => k.startsWith(`${key}:repaired:`))
    .map(([, v]) => v)

const BLANK = JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e1', name: ' ' }, { id: 'e2', name: 'Supino' }, { id: 'e3', name: 'supino' }] })
const REMO = { id: ids.exercise('e4'), name: 'Remo' }

describe('a stored document whose names the app repairs as it reads them', () => {
  it('keeps the stored text aside before saving the repaired names over it', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: BLANK })
    const page = openOn(storage)
    const read = page.loadAll().exercises
    expect(storage.data[STORE_ADDRESS.exercises]).toBe(BLANK)
    expect(saveStore(page, 'exercises', [...read, REMO])).toBe(true)
    expect(copies(storage.data, STORE_ADDRESS.exercises)).toEqual([BLANK])
    expect(JSON.parse(storage.data[STORE_ADDRESS.exercises]).exercises).toEqual([...read, REMO])
  })

  it('keeps both texts when an older device writes blank names again after this build repaired them', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: BLANK })
    const page = openOn(storage)
    saveStore(page, 'exercises', page.loadAll().exercises)
    const olderDevice = JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e1', name: '' }] })
    storage.data[STORE_ADDRESS.exercises] = olderDevice
    saveStore(page, 'exercises', page.loadAll().exercises)
    expect(copies(storage.data, STORE_ADDRESS.exercises).sort()).toEqual([BLANK, olderDevice].sort())
  })

  it('keeps nothing aside for a document it reads as stored, whatever order its keys are in', () => {
    const text = JSON.stringify({ exercises: [{ name: 'Supino', id: 'e1' }], version: EXERCISES_SCHEMA_VERSION })
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: text })
    const page = openOn(storage)
    saveStore(page, 'exercises', [...page.loadAll().exercises, REMO])
    expect(Object.keys(storage.data)).toEqual([STORE_ADDRESS.exercises])
  })

  it('leaves a correction stored under a cased name in place as it opens, and keeps that text aside before the next save', () => {
    const cased = JSON.stringify({ version: EQUIPMENT_SCHEMA_VERSION, custom: [], gyms: [], activeGymId: null, needs: { 'Supino Reto': ['bench'] } })
    const storage = memoryStorage({ [STORE_ADDRESS.equipment]: cased })
    const page = openOn(storage)
    const read = page.loadAll().equipment
    expect(storage.data[STORE_ADDRESS.equipment]).toBe(cased)
    expect(saveStore(page, 'equipment', { ...read, needs: { ...read.needs, planks: [] } })).toBe(true)
    expect(copies(storage.data, STORE_ADDRESS.equipment)).toEqual([cased])
    expect(JSON.parse(storage.data[STORE_ADDRESS.equipment]).needs).toEqual({ 'supino reto': ['bench'], planks: [] })
  })
})

const stamp = (at: string) => ({ text: 'Bom', createdAt: at, updatedAt: at })

const fullSessions = (reason: string) =>
  JSON.stringify({
    version: WORKOUT_SESSIONS_SCHEMA_VERSION,
    sessions: [
      {
        id: 's1',
        date: '2026-05-01',
        workoutDayId: 'd1',
        dayName: 'Peito',
        exercises: [
          {
            exerciseId: 'e1',
            sets: [{ done: true, kg: 80, reps: 8, rir: 2 }, { done: false, kg: null, reps: null, rir: null }],
            target: { kg: 80, reps: 8, rir: 1, rirMax: 2, light: true },
            reason,
            planned: { role: 'main', sets: 4, reps: { min: 6, max: 8 } },
            note: stamp('2026-05-01T21:00:00'),
          },
        ],
        cardio: { done: true, minutes: 20, at: 1 },
        note: stamp('2026-05-01T21:30:00'),
        feel: 4,
        after: [{ date: '2026-05-02', exerciseId: 'e1', note: stamp('2026-05-02T08:00:00') }],
      },
    ],
  })

describe('a stored document of a Store that has no names to repair', () => {
  const sessionsOn = (text: string) => {
    const storage = memoryStorage({ ...storedExercises('e1'), [STORE_ADDRESS.workoutSessions]: text })
    const page = openOn(storage)
    return { storage, page, read: page.loadAll().workoutSessions }
  }

  it('keeps the stored text aside when the sessions reader drops an empty reason', () => {
    const text = fullSessions('')
    const { storage, page, read } = sessionsOn(text)
    expect(read[0].exercises[0]).not.toHaveProperty('reason')
    expect(saveStore(page, 'workoutSessions', read)).toBe(true)
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions)).toEqual([text])
  })

  it('keeps nothing aside for sessions with every optional field present', () => {
    const { storage, page, read } = sessionsOn(fullSessions('Dor no ombro'))
    expect(read[0].exercises[0].reason).toBe('Dor no ombro')
    saveStore(page, 'workoutSessions', read)
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions)).toEqual([])
  })

  it('keeps nothing aside for sessions with no optional field', () => {
    const text = JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [{ id: 's1', date: '2026-05-01', workoutDayId: null, exercises: [{ exerciseId: 'e1', sets: [] }] }] })
    const { storage, page, read } = sessionsOn(text)
    saveStore(page, 'workoutSessions', read)
    expect(copies(storage.data, STORE_ADDRESS.workoutSessions)).toEqual([])
  })

  it('keeps nothing aside for settings as the app writes them', () => {
    const text = JSON.stringify({ version: SETTINGS_SCHEMA_VERSION, rest: { main: 180, secondary: 120, isolation: 90, abs: 60 }, sound: false, automaticRest: true, progression: DEFAULT_PROGRESSION })
    const storage = memoryStorage({ [STORE_ADDRESS.settings]: text })
    const page = openOn(storage)
    const read = page.loadAll().settings
    expect(read.sound).toBe(false)
    saveStore(page, 'settings', { ...read, sound: true })
    expect(copies(storage.data, STORE_ADDRESS.settings)).toEqual([])
  })
})
