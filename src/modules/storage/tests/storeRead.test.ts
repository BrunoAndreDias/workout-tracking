import { describe, expect, it } from 'vitest'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { failingStorage } from '../testing.ts'
import { openOn } from './pages.ts'
import { storedSessions } from '../../../domain/workoutFixtures.ts'

const ADDRESS = STORE_ADDRESS.exercises
const SAVED = `{"version":${EXERCISES_SCHEMA_VERSION},"exercises":[{"id":"x1","name":"Supino"}]}`

describe('a store never saved or saved as empty text', () => {
  it('loads fresh and is neither exported nor named as left out', () => {
    for (const storage of [memoryStorage({}), memoryStorage({ [ADDRESS]: '' })]) {
      const page = openOn(storage)
      expect(page.loadAll().exercises).toEqual([])
      expect(page.exportBackup(new Date())).toMatchObject({ file: { stores: {} }, skipped: [] })
    }
  })
})

describe('exporting a store the browser refuses to read', () => {
  it('leaves that store out, names it in Portuguese and exports the others', () => {
    const sessions = JSON.stringify(storedSessions([]))
    const storage = failingStorage({ [ADDRESS]: SAVED, [STORE_ADDRESS.workoutSessions]: sessions })
    storage.failRead(ADDRESS, 'always')
    const { file, skipped } = openOn(storage).exportBackup(new Date())
    expect(skipped).toEqual(['exercícios'])
    expect(file.stores).toEqual({ workoutSessions: JSON.parse(sessions) })
  })
})

describe('exporting a store at an older version', () => {
  it('writes the document as stored, for import to migrate', () => {
    const v1 = { version: 1, sessions: [{ id: 's1', date: '2026-10-05', workoutDayId: null, exercises: [], notes: 'Bom treino' }] }
    const { file, skipped } = openOn(memoryStorage({ [STORE_ADDRESS.workoutSessions]: JSON.stringify(v1) })).exportBackup(new Date())
    expect(skipped).toEqual([])
    expect(file.stores).toEqual({ workoutSessions: v1 })
  })
})
