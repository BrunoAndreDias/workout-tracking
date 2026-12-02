import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from './memoryStorage.ts'
import type { StorageLike } from './persistence.ts'
import { exportBackup } from './backup.ts'
import { readStoreDocument, STORES } from './stores.ts'
import type { StoreDef } from './stores.ts'
import type { Exercise } from './workouts.ts'
import { createStorageSession } from './storageSession.ts'
import type { StorageSession } from './storageSession.ts'

let page: StorageSession
beforeEach(() => {
  page = createStorageSession()
})

const KEY = STORES.exercises.key
const SAVED = '{"version":1,"exercises":[{"id":"x1","name":"Supino"}]}'

const blocked: StorageLike = {
  getItem: () => {
    throw new DOMException('The operation is insecure.', 'SecurityError')
  },
  setItem: () => undefined,
}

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

describe('readStoreDocument', () => {
  it('says failed when the browser refuses the read', () => {
    expect(readStoreDocument(blocked, STORES.exercises)).toEqual({ kind: 'failed' })
  })

  it('says absent for a store never saved or saved empty', () => {
    expect(readStoreDocument(memoryStorage(), STORES.exercises)).toEqual({ kind: 'absent' })
    expect(readStoreDocument(memoryStorage({ [KEY]: '' }), STORES.exercises)).toEqual({ kind: 'absent' })
  })

  it('says unreadable, with the text, for corrupt JSON and for a document the parser refuses', () => {
    expect(readStoreDocument(memoryStorage({ [KEY]: '{nope' }), STORES.exercises)).toEqual({ kind: 'unreadable', text: '{nope' })
    const v99 = '{"version":99,"exercises":[]}'
    expect(readStoreDocument(memoryStorage({ [KEY]: v99 }), STORES.exercises)).toEqual({ kind: 'unreadable', text: v99 })
  })

  it('gives the document as stored, its parsed value and its text', () => {
    expect(readStoreDocument(memoryStorage({ [KEY]: SAVED }), STORES.exercises)).toEqual({
      kind: 'read',
      doc: JSON.parse(SAVED),
      value: [{ id: 'x1', name: 'Supino' }],
      text: SAVED,
    })
  })

  it('rethrows a parser that throws, since that is a bug and not a bad document', () => {
    expect(() => readStoreDocument(memoryStorage({ [KEY]: SAVED }), throwingParse)).toThrow('parser bug')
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
  afterEach(() => vi.restoreAllMocks())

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
