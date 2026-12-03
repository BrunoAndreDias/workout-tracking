import { beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../memoryStorage.ts'
import { createStorageSession, exportBackup, STORES } from '../session.ts'
import type { StorageSession, StoreDef } from '../session.ts'
import type { Exercise } from '../../../domain/workouts.ts'

let page: StorageSession
beforeEach(() => {
  page = createStorageSession()
})

const KEY = STORES.exercises.key
const SAVED = '{"version":1,"exercises":[{"id":"x1","name":"Supino"}]}'

const throwingParse: StoreDef<readonly string[]> = {
  key: KEY,
  label: 'exercícios',
  version: 1,
  parse: () => {
    throw new TypeError('parser bug')
  },
  toDoc: (names) => ({ names }),
  fresh: () => [],
}

describe('a store never saved or saved as empty text', () => {
  it('loads fresh and is neither exported nor named as left out', () => {
    for (const storage of [memoryStorage(), memoryStorage({ [KEY]: '' })]) {
      expect(page.loadStore(STORES.exercises, storage)).toEqual([])
      expect(exportBackup(storage, STORES)).toMatchObject({ file: { stores: {} }, skipped: [] })
    }
  })
})

describe('loading a store whose parser throws', () => {
  it('throws to the crash page and keeps no unreadable copy', () => {
    const storage = memoryStorage({ [KEY]: SAVED })
    expect(() => page.loadStore(throwingParse, storage)).toThrow('parser bug')
    expect(storage.data).toEqual({ [KEY]: SAVED })
  })
})

describe('exporting a store whose parser throws', () => {
  it('leaves that store out, names it, logs the error and exports the others', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const exercises: StoreDef<readonly Exercise[]> = {
      ...STORES.exercises,
      parse: () => {
        throw new TypeError('parser bug')
      },
    }
    const sessions = '{"version":4,"sessions":[]}'
    const storage = memoryStorage({ [KEY]: SAVED, [STORES.workoutSessions.key]: sessions })
    const { file, skipped } = exportBackup(storage, { ...STORES, exercises }, new Date('2026-12-01T10:00:00.000Z'))
    expect(skipped).toEqual(['exercises'])
    expect(file.stores).toEqual({ workoutSessions: JSON.parse(sessions) })
    expect(logged).toHaveBeenCalledWith('Export could not read exercises', expect.objectContaining({ message: 'parser bug' }))
  })
})

describe('exporting a store at an older version', () => {
  it('writes the document as stored, for import to migrate', () => {
    const v1 = { version: 1, sessions: [{ id: 's1', date: '2026-10-05', workoutDayId: null, exercises: [], notes: 'Bom treino' }] }
    const { file, skipped } = exportBackup(memoryStorage({ [STORES.workoutSessions.key]: JSON.stringify(v1) }), STORES)
    expect(skipped).toEqual([])
    expect(file.stores).toEqual({ workoutSessions: v1 })
  })
})
