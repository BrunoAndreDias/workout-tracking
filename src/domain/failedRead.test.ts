import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fullStorage, memoryStorage } from './memoryStorage.ts'
import type { ExerciseId } from './types.ts'
import { session } from './workoutFixtures.ts'

const KEY = 'workout-tracking:exercises'
const SAVED = '{"version":1,"exercises":[{"id":"x1","name":"Supino"}]}'
const bench = [{ id: 'x1' as ExerciseId, name: 'Supino' }]
const row = [{ id: 'x2' as ExerciseId, name: 'Remada' }]

function failingReads(initial: Record<string, string>) {
  const storage = Object.assign(memoryStorage(initial), { fail: (_key: string): boolean => false })
  const read = storage.getItem
  storage.getItem = (key: string) => {
    if (storage.fail(key)) throw new DOMException('The operation is insecure.', 'SecurityError')
    return read(key)
  }
  return storage
}

async function startPage() {
  vi.resetModules()
  const [stores, health, backup] = await Promise.all([import('./stores.ts'), import('./storageHealth.ts'), import('./backup.ts')])
  return { ...stores, ...health, ...backup }
}

beforeEach(() => vi.resetModules())

describe('a store whose read throws', () => {
  it('loads as empty and keeps its text through every save of that page, even after a read that works; the next start loads it', async () => {
    const storage = failingReads({ [KEY]: SAVED })
    const page = await startPage()
    storage.fail = (key) => key === KEY
    expect(page.loadStore(page.STORES.exercises, storage)).toEqual([])
    storage.fail = () => false
    expect(page.loadStore(page.STORES.exercises, storage)).toEqual(bench)
    expect(page.unreadStores()).toEqual([KEY])
    expect(page.saveStore(page.STORES.exercises, [], storage)).toBe(false)
    expect(page.saveStore(page.STORES.exercises, row, storage)).toBe(false)
    expect(storage.data[KEY]).toBe(SAVED)
    expect(page.storageFull()).toBe(false)

    const next = await startPage()
    expect(next.loadStore(next.STORES.exercises, storage)).toEqual(bench)
    expect(next.unreadStores()).toEqual([])
    expect(next.saveStore(next.STORES.exercises, [...bench, ...row], storage)).toBe(true)
    expect(JSON.parse(storage.data[KEY]).exercises).toHaveLength(2)
  })

  it('keeps an older version in place when its copy found no room and a later read in that page throws', async () => {
    const original = JSON.stringify({ version: 1, sessions: [{ id: 's1', date: '2026-10-05', workoutDayId: null, exercises: [], notes: 'Bom treino' }] })
    const key = 'workout-tracking:workout-sessions'
    const storage = fullStorage({ [key]: original })
    storage.refuse = (k) => k.startsWith(`${key}:`)
    const page = await startPage()
    const loaded = page.loadStore(page.STORES.workoutSessions, storage)
    const read = storage.getItem
    storage.getItem = () => {
      throw new DOMException('blocked', 'SecurityError')
    }
    page.loadStore(page.STORES.workoutSessions, storage)
    storage.getItem = read
    expect(page.saveStore(page.STORES.workoutSessions, loaded, storage)).toBe(false)
    expect(storage.data).toEqual({ [key]: original })
  })

  it('leaves the other stores to load and save as usual', async () => {
    const storage = failingReads({ [KEY]: SAVED })
    const page = await startPage()
    storage.fail = (key) => key === KEY
    page.loadStore(page.STORES.exercises, storage)
    expect(page.loadStore(page.STORES.workoutSessions, storage)).toEqual([])
    const logged = session('s1', '2026-10-05', [])
    expect(page.saveStore(page.STORES.workoutSessions, [logged], storage)).toBe(true)
    expect(storage.data[page.STORES.workoutSessions.key]).toBe(JSON.stringify({ version: 4, sessions: [logged] }))
  })

  it('is reported for every store when there is no storage at all', async () => {
    const page = await startPage()
    page.loadAll(null)
    expect(page.unreadStores()).toEqual(page.STORE_NAMES.map((name) => page.STORES[name].key))
  })

  it('is left out of an export and named as skipped, so the file does not look complete', async () => {
    const storage = failingReads({ [KEY]: SAVED, 'workout-tracking:workout-sessions': '{"version":4,"sessions":[]}' })
    const page = await startPage()
    storage.fail = (key) => key === KEY
    const { file, skipped } = page.exportBackup(storage, page.STORES, new Date('2026-11-30T10:00:00.000Z'))
    expect(skipped).toEqual(['exercises'])
    expect(file.stores).not.toHaveProperty('exercises')
    expect(file.stores).toHaveProperty('workoutSessions')
  })

  it('stops a Backup from being applied in that page, changing nothing', async () => {
    const storage = failingReads({ [KEY]: SAVED })
    const page = await startPage()
    storage.fail = (key) => key === KEY
    const current = page.loadAll(storage)
    storage.fail = () => false
    const merged = page.mergeBackup(current, { ...current, exercises: row })
    if (!merged.ok) throw new Error(merged.error)
    const result = page.writeAll(merged.data, storage, 'merge')
    expect(result).toEqual({ ok: false, error: 'Não foi possível ler os dados deste navegador. Recarrega a página antes de importar. Não foi alterado nada.' })
    expect(storage.data).toEqual({ [KEY]: SAVED })
  })
})
