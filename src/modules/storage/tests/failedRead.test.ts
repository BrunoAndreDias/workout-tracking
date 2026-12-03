import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS, STORE_ADDRESSES } from '../addresses.ts'
import { mergeBackup } from '../session.ts'
import { failingStorage } from '../memoryStorage.ts'
import { session, ids } from '../../../domain/workoutFixtures.ts'
import { openOn } from './pages.ts'

const KEY = STORE_ADDRESS.exercises
const SESSIONS = STORE_ADDRESS.workoutSessions
const SAVED = '{"version":1,"exercises":[{"id":"x1","name":"Supino"}]}'
const bench = [{ id: ids.exercise('x1'), name: 'Supino' }]
const row = [{ id: ids.exercise('x2'), name: 'Remada' }]

describe('a store whose read throws', () => {
  it('loads as empty and keeps its text through every save of that page, even after a read that works; the next start loads it', () => {
    const storage = failingStorage({ [KEY]: SAVED })
    const page = openOn(storage)
    storage.failRead(KEY, 'always')
    expect(page.loadAll().exercises).toEqual([])
    storage.readWorks(KEY)
    expect(page.loadAll().exercises).toEqual(bench)
    expect(page.unreadStores()).toEqual([KEY])
    expect(page.saveStore('exercises', [])).toBe(false)
    expect(page.saveStore('exercises', row)).toBe(false)
    expect(storage.data[KEY]).toBe(SAVED)
    expect(page.storageFull()).toBe(false)

    const next = openOn(storage)
    expect(next.loadAll().exercises).toEqual(bench)
    expect(next.unreadStores()).toEqual([])
    expect(next.saveStore('exercises', [...bench, ...row])).toBe(true)
    expect(JSON.parse(storage.data[KEY]).exercises).toHaveLength(2)
  })

  it('keeps an older version in place when its copy found no room and a later read in that page throws', () => {
    const original = JSON.stringify({ version: 1, sessions: [{ id: 's1', date: '2026-10-05', workoutDayId: null, exercises: [], notes: 'Bom treino' }] })
    const storage = failingStorage({ [SESSIONS]: original })
    storage.refuse = (k) => k.startsWith(`${SESSIONS}:`)
    const page = openOn(storage)
    const loaded = page.loadAll().workoutSessions
    storage.failRead(SESSIONS, 'always')
    page.loadAll()
    storage.readWorks(SESSIONS)
    expect(page.saveStore('workoutSessions', loaded)).toBe(false)
    expect(storage.data).toEqual({ [SESSIONS]: original })
  })

  it('leaves the other stores to load and save as usual', () => {
    const storage = failingStorage({ [KEY]: SAVED })
    const page = openOn(storage)
    storage.failRead(KEY, 'always')
    page.loadAll()
    expect(page.loadAll().workoutSessions).toEqual([])
    const logged = session('s1', '2026-10-05', [])
    expect(page.saveStore('workoutSessions', [logged])).toBe(true)
    expect(storage.data[SESSIONS]).toBe(JSON.stringify({ version: 4, sessions: [logged] }))
  })

  it('is reported for every store when the browser refuses every read', () => {
    const storage = failingStorage()
    for (const address of STORE_ADDRESSES) storage.failRead(address, 'always')
    const page = openOn(storage)
    page.loadAll()
    expect(page.unreadStores()).toEqual(STORE_ADDRESSES)
  })

  it('is left out of an export and named as skipped, so the file does not look complete', () => {
    const storage = failingStorage({ [KEY]: SAVED, [SESSIONS]: '{"version":4,"sessions":[]}' })
    storage.failRead(KEY, 'always')
    const { file, skipped } = openOn(storage).exportBackup()
    expect(skipped).toEqual(['exercícios'])
    expect(file.stores).not.toHaveProperty('exercises')
    expect(file.stores).toHaveProperty('workoutSessions')
  })

  it('stops a Backup from being applied in that page, changing nothing', () => {
    const storage = failingStorage({ [KEY]: SAVED })
    const page = openOn(storage)
    storage.failRead(KEY, 'always')
    const current = page.loadAll()
    storage.readWorks(KEY)
    const merged = mergeBackup(current, { ...current, exercises: row })
    if (!merged.ok) throw new Error(merged.error)
    const result = page.writeAll(merged.value, 'merge')
    expect(result).toEqual({ ok: false, error: 'Não foi possível ler os dados deste navegador. Recarrega a página antes de importar. Não foi alterado nada.' })
    expect(storage.data).toEqual({ [KEY]: SAVED })
  })

  it('stops a Backup when the read just before its writes throws, changing nothing and naming the store', () => {
    const storage = failingStorage({ [KEY]: SAVED })
    const page = openOn(storage)
    const current = page.loadAll()
    storage.failRead(KEY, 'always')
    const result = page.writeAll({ ...current, exercises: row }, 'replace')
    expect(result).toEqual({ ok: false, error: 'Não foi possível ler os dados deste navegador. Recarrega a página antes de importar. Não foi alterado nada.' })
    expect(storage.data).toEqual({ [KEY]: SAVED })
    expect(page.unreadStores()).toEqual([KEY])
  })
})
