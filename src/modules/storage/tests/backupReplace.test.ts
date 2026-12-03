import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS, STORE_ADDRESSES } from '../addresses.ts'
import { freshEquipment } from '../../../domain/equipment.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { fullStorage } from '../memoryStorage.ts'
import { openOn } from './pages.ts'
import { EMPTY, filled, merged, SUPINO_EXERCISE } from './backupFixtures.ts'

describe('replacing everything keeps a copy of what it replaces', () => {
  const copiesOf = (data: Record<string, string>) =>
    Object.entries(data)
      .filter(([k]) => k.includes(':replaced:'))
      .map(([k, v]) => [k.slice(0, k.indexOf(':replaced:')), v])

  it('keeps the old text of every store, before writing any store', () => {
    const storage = filled()
    const page = openOn(storage)
    const old = { ...storage.data }
    const writes: string[] = []
    const write = storage.setItem
    storage.setItem = (k: string, v: string) => {
      writes.push(k)
      write(k, v)
    }
    expect(page.writeAll({ ...EMPTY, exercises: [SUPINO_EXERCISE] }, 'replace')).toEqual({ ok: true })
    expect(copiesOf(storage.data)).toEqual(STORE_ADDRESSES.map((key) => [key, old[key]]))
    expect(writes.slice(0, 4).every((k) => k.includes(':replaced:'))).toBe(true)
    expect(page.loadAll().equipment).toEqual(freshEquipment())
  })

  it('refuses the replace and changes no store when a copy cannot be kept, and keeps the copies already made', () => {
    const storage = fullStorage(filled().data)
    const page = openOn(storage)
    const old = { ...storage.data }
    storage.refuse = (key) => key.startsWith(`${STORE_ADDRESS.equipment}:replaced:`)
    expect(page.writeAll(EMPTY, 'replace')).toEqual({
      ok: false,
      error: 'Não foi possível guardar uma cópia dos dados atuais antes de os substituir: o armazenamento do navegador não tem espaço. Não foi alterado nada.',
    })
    expect(STORE_ADDRESSES.map((key) => storage.data[key])).toEqual(STORE_ADDRESSES.map((key) => old[key]))
    expect(copiesOf(storage.data)).toEqual([STORE_ADDRESS.exercises, STORE_ADDRESS.workoutPlans, STORE_ADDRESS.workoutSessions].map((key) => [key, old[key]]))
  })

  it('keeps no copy of a store never saved', () => {
    const storage = filled()
    const page = openOn(storage)
    delete storage.data[STORE_ADDRESS.exercises]
    expect(page.writeAll(EMPTY, 'replace')).toEqual({ ok: true })
    expect(copiesOf(storage.data).map(([key]) => key)).not.toContain(STORE_ADDRESS.exercises)
  })

  it('keeps each distinct text once, however often it is replaced, and only the two newest per Store', () => {
    const storage = filled()
    const page = openOn(storage)
    const old = { ...storage.data }
    const incoming = page.loadAll()
    expect(page.writeAll(EMPTY, 'replace')).toEqual({ ok: true })
    expect(page.writeAll(incoming, 'replace')).toEqual({ ok: true })
    for (const key of STORE_ADDRESSES) expect(copiesOf(storage.data)).toContainEqual([key, old[key]])
    expect(page.writeAll(EMPTY, 'replace')).toEqual({ ok: true })
    const kept = copiesOf(storage.data)
    expect(kept).toHaveLength(new Set(kept.map(([key, text]) => `${key}\n${text}`)).size)
    for (const key of STORE_ADDRESSES) expect(kept.filter(([k]) => k === key).length).toBeLessThanOrEqual(2)
  })

  it('keeps no copy when merging, since a merge loses nothing', () => {
    const storage = filled()
    const page = openOn(storage)
    expect(page.writeAll(merged(page.loadAll(), { ...EMPTY, exercises: [{ id: ids.exercise('ex-remo'), name: 'Remo' }] }), 'merge')).toEqual({ ok: true })
    expect(copiesOf(storage.data)).toEqual([])
  })
})
