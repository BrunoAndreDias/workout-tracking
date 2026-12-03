import { beforeEach, describe, expect, it } from 'vitest'
import { freshEquipment } from '../../../domain/equipment.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { fullStorage } from '../memoryStorage.ts'
import { createStorageSession, STORES, writeAll } from '../session.ts'
import type { StorageSession } from '../session.ts'
import { EMPTY, filled, merged, SUPINO_EXERCISE } from './backupFixtures.ts'

let page: StorageSession
beforeEach(() => {
  page = createStorageSession()
})

describe('replacing everything keeps a copy of what it replaces', () => {
  const copiesOf = (data: Record<string, string>) =>
    Object.entries(data)
      .filter(([k]) => k.includes(':replaced:'))
      .map(([k, v]) => [k.slice(0, k.indexOf(':replaced:')), v])

  it('keeps the old text of every store, before writing any store', () => {
    const storage = filled(page)
    const old = { ...storage.data }
    const writes: string[] = []
    const write = storage.setItem
    storage.setItem = (k: string, v: string) => {
      writes.push(k)
      write(k, v)
    }
    expect(writeAll(page, { ...EMPTY, exercises: [SUPINO_EXERCISE] }, storage, 'replace')).toEqual({ ok: true })
    expect(copiesOf(storage.data)).toEqual(Object.values(STORES).map(({ key }) => [key, old[key]]))
    expect(writes.slice(0, 4).every((k) => k.includes(':replaced:'))).toBe(true)
    expect(page.loadAll(storage).equipment).toEqual(freshEquipment())
  })

  it('refuses the replace and changes no store when a copy cannot be kept, and keeps the copies already made', () => {
    const storage = fullStorage(filled(page).data)
    const old = { ...storage.data }
    storage.refuse = (key) => key.startsWith(`${STORES.equipment.key}:replaced:`)
    expect(writeAll(page, EMPTY, storage, 'replace')).toEqual({
      ok: false,
      error: 'Não foi possível guardar uma cópia dos dados atuais antes de os substituir: o armazenamento do navegador não tem espaço. Não foi alterado nada.',
    })
    expect(Object.values(STORES).map(({ key }) => storage.data[key])).toEqual(Object.values(STORES).map(({ key }) => old[key]))
    expect(copiesOf(storage.data)).toEqual([STORES.exercises, STORES.workoutPlans, STORES.workoutSessions].map(({ key }) => [key, old[key]]))
  })

  it('keeps no copy of a store never saved', () => {
    const storage = filled(page)
    delete storage.data[STORES.exercises.key]
    expect(writeAll(page, EMPTY, storage, 'replace')).toEqual({ ok: true })
    expect(copiesOf(storage.data).map(([key]) => key)).not.toContain(STORES.exercises.key)
  })

  it('keeps each distinct text once, however often it is replaced, and only the two newest per Store', () => {
    const storage = filled(page)
    const old = { ...storage.data }
    const incoming = page.loadAll(storage)
    expect(writeAll(page, EMPTY, storage, 'replace')).toEqual({ ok: true })
    expect(writeAll(page, incoming, storage, 'replace')).toEqual({ ok: true })
    for (const { key } of Object.values(STORES)) expect(copiesOf(storage.data)).toContainEqual([key, old[key]])
    expect(writeAll(page, EMPTY, storage, 'replace')).toEqual({ ok: true })
    const kept = copiesOf(storage.data)
    expect(kept).toHaveLength(new Set(kept.map(([key, text]) => `${key}\n${text}`)).size)
    for (const { key } of Object.values(STORES)) expect(kept.filter(([k]) => k === key).length).toBeLessThanOrEqual(2)
  })

  it('keeps no copy when merging, since a merge loses nothing', () => {
    const storage = filled(page)
    expect(writeAll(page, merged(page.loadAll(storage), { ...EMPTY, exercises: [{ id: ids.exercise('ex-remo'), name: 'Remo' }] }), storage, 'merge')).toEqual({ ok: true })
    expect(copiesOf(storage.data)).toEqual([])
  })
})
