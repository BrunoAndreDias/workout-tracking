import { describe, expect, it } from 'vitest'
import { exportBackup, mergeBackup, writeAll } from './backup.ts'
import { failingReads, fullStorage } from './memoryStorage.ts'
import { createStorageSession } from './storageSession.ts'
import { STORE_NAMES, STORES } from './stores.ts'
import type { ExerciseId } from './types.ts'
import { session } from './workoutFixtures.ts'

const KEY = 'workout-tracking:exercises'
const SAVED = '{"version":1,"exercises":[{"id":"x1","name":"Supino"}]}'
const bench = [{ id: 'x1' as ExerciseId, name: 'Supino' }]
const row = [{ id: 'x2' as ExerciseId, name: 'Remada' }]

describe('a store whose read throws', () => {
  it('loads as empty and keeps its text through every save of that page, even after a read that works; the next start loads it', () => {
    const storage = failingReads({ [KEY]: SAVED })
    const page = createStorageSession()
    storage.fail = (key) => key === KEY
    expect(page.loadStore(STORES.exercises, storage)).toEqual([])
    storage.fail = () => false
    expect(page.loadStore(STORES.exercises, storage)).toEqual(bench)
    expect(page.unreadStores()).toEqual([KEY])
    expect(page.saveStore(STORES.exercises, [], storage)).toBe(false)
    expect(page.saveStore(STORES.exercises, row, storage)).toBe(false)
    expect(storage.data[KEY]).toBe(SAVED)
    expect(page.storageFull()).toBe(false)

    const next = createStorageSession()
    expect(next.loadStore(STORES.exercises, storage)).toEqual(bench)
    expect(next.unreadStores()).toEqual([])
    expect(next.saveStore(STORES.exercises, [...bench, ...row], storage)).toBe(true)
    expect(JSON.parse(storage.data[KEY]).exercises).toHaveLength(2)
  })

  it('keeps an older version in place when its copy found no room and a later read in that page throws', () => {
    const original = JSON.stringify({ version: 1, sessions: [{ id: 's1', date: '2026-10-05', workoutDayId: null, exercises: [], notes: 'Bom treino' }] })
    const key = 'workout-tracking:workout-sessions'
    const storage = fullStorage({ [key]: original })
    storage.refuse = (k) => k.startsWith(`${key}:`)
    const page = createStorageSession()
    const loaded = page.loadStore(STORES.workoutSessions, storage)
    const read = storage.getItem
    storage.getItem = () => {
      throw new DOMException('blocked', 'SecurityError')
    }
    page.loadStore(STORES.workoutSessions, storage)
    storage.getItem = read
    expect(page.saveStore(STORES.workoutSessions, loaded, storage)).toBe(false)
    expect(storage.data).toEqual({ [key]: original })
  })

  it('leaves the other stores to load and save as usual', () => {
    const storage = failingReads({ [KEY]: SAVED })
    const page = createStorageSession()
    storage.fail = (key) => key === KEY
    page.loadStore(STORES.exercises, storage)
    expect(page.loadStore(STORES.workoutSessions, storage)).toEqual([])
    const logged = session('s1', '2026-10-05', [])
    expect(page.saveStore(STORES.workoutSessions, [logged], storage)).toBe(true)
    expect(storage.data[STORES.workoutSessions.key]).toBe(JSON.stringify({ version: 4, sessions: [logged] }))
  })

  it('is reported for every store when there is no storage at all', () => {
    const page = createStorageSession()
    page.loadAll(null)
    expect(page.unreadStores()).toEqual(STORE_NAMES.map((name) => STORES[name].key))
  })

  it('is left out of an export and named as skipped, so the file does not look complete', () => {
    const storage = failingReads({ [KEY]: SAVED, 'workout-tracking:workout-sessions': '{"version":4,"sessions":[]}' })
    storage.fail = (key) => key === KEY
    const { file, skipped } = exportBackup(storage, STORES, new Date('2026-11-30T10:00:00.000Z'))
    expect(skipped).toEqual(['exercises'])
    expect(file.stores).not.toHaveProperty('exercises')
    expect(file.stores).toHaveProperty('workoutSessions')
  })

  it('stops a Backup from being applied in that page, changing nothing', () => {
    const storage = failingReads({ [KEY]: SAVED })
    const page = createStorageSession()
    storage.fail = (key) => key === KEY
    const current = page.loadAll(storage)
    storage.fail = () => false
    const merged = mergeBackup(current, { ...current, exercises: row })
    if (!merged.ok) throw new Error(merged.error)
    const result = writeAll(page, merged.value, storage, 'merge')
    expect(result).toEqual({ ok: false, error: 'Não foi possível ler os dados deste navegador. Recarrega a página antes de importar. Não foi alterado nada.' })
    expect(storage.data).toEqual({ [KEY]: SAVED })
  })

  it('stops a Backup when the read just before its writes throws, changing nothing and naming the store', () => {
    const storage = failingReads({ [KEY]: SAVED })
    const page = createStorageSession()
    const current = page.loadAll(storage)
    storage.fail = (key) => key === KEY
    const result = writeAll(page, { ...current, exercises: row }, storage, 'replace')
    expect(result).toEqual({ ok: false, error: 'Não foi possível ler os dados deste navegador. Recarrega a página antes de importar. Não foi alterado nada.' })
    expect(storage.data).toEqual({ [KEY]: SAVED })
    expect(page.unreadStores()).toEqual([KEY])
  })
})
