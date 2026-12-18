import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS, STORE_ADDRESSES } from '../addresses.ts'
import { freshEquipment } from '../../equipment/equipment.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { fullStorage, recordWrites } from '../testing.ts'
import { openOn } from './pages.ts'
import { EMPTY, filled, parsed, SUPINO_EXERCISE } from './backupFixtures.ts'
import { freshSettings } from '../../settings/settings.ts'
import { settingsAfter } from '../../settings/settingsAfter.ts'

describe('replacing everything keeps a copy of what it replaces', () => {
  const copiesOf = (data: Record<string, string>) =>
    Object.entries(data)
      .filter(([k]) => k.includes(':replaced:'))
      .map(([k, v]) => [k.slice(0, k.indexOf(':replaced:')), v])

  it('keeps the old text of every store, before writing any store', () => {
    const storage = filled()
    const page = openOn(storage)
    const old = { ...storage.data }
    const writes = recordWrites(storage)
    expect(page.restore({ ...EMPTY, exercises: [SUPINO_EXERCISE] }, 'replace')).toEqual({ ok: true })
    expect(copiesOf(storage.data)).toEqual(STORE_ADDRESSES.map((key) => [key, old[key]]))
    expect(writes.slice(0, STORE_ADDRESSES.length).every((k) => k.includes(':replaced:'))).toBe(true)
    expect(page.loadAll().equipment).toEqual(freshEquipment())
  })

  it('refuses the replace and changes no store when a copy cannot be kept, and keeps the copies already made', () => {
    const storage = fullStorage(filled().data)
    const page = openOn(storage)
    const old = { ...storage.data }
    storage.refuse = (key) => key.startsWith(`${STORE_ADDRESS.equipment}:replaced:`)
    expect(page.restore(EMPTY, 'replace')).toEqual({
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
    expect(page.restore(EMPTY, 'replace')).toEqual({ ok: true })
    expect(copiesOf(storage.data).map(([key]) => key)).not.toContain(STORE_ADDRESS.exercises)
  })

  it('keeps each distinct text once, however often it is replaced, and only the two newest per Store', () => {
    const storage = filled()
    const page = openOn(storage)
    const old = { ...storage.data }
    const incoming = page.loadAll()
    expect(page.restore(EMPTY, 'replace')).toEqual({ ok: true })
    expect(page.restore(incoming, 'replace')).toEqual({ ok: true })
    for (const key of STORE_ADDRESSES) expect(copiesOf(storage.data)).toContainEqual([key, old[key]])
    expect(page.restore(EMPTY, 'replace')).toEqual({ ok: true })
    const kept = copiesOf(storage.data)
    expect(kept).toHaveLength(new Set(kept.map(([key, text]) => `${key}\n${text}`)).size)
    for (const key of STORE_ADDRESSES) expect(kept.filter(([k]) => k === key).length).toBeLessThanOrEqual(2)
  })

  it('keeps no copy when merging, since a merge loses nothing', () => {
    const storage = filled()
    const page = openOn(storage)
    expect(page.restore({ ...EMPTY, exercises: [{ id: ids.exercise('ex-remo'), name: 'Remo' }] }, 'merge')).toEqual({ ok: true })
    expect(copiesOf(storage.data)).toEqual([])
  })
})

describe('replacing the settings', () => {
  it('takes the file’s settings, and the defaults from a file without them', () => {
    const storage = filled()
    const theirs = settingsAfter({ type: 'setRestLength', role: 'abs', seconds: 30 })
    expect(openOn(storage).restore({ ...EMPTY, settings: theirs }, 'replace')).toEqual({ ok: true })
    expect(openOn(storage).loadAll().settings).toEqual(theirs)
    const { file } = openOn(filled()).exportBackup(new Date())
    const { settings: _, ...withoutSettings } = file.stores
    expect(openOn(storage).restore(parsed({ ...file, stores: withoutSettings }), 'replace')).toEqual({ ok: true })
    expect(openOn(storage).loadAll().settings).toEqual(freshSettings())
  })

  it('takes the file’s progression', () => {
    const storage = filled()
    const theirs = settingsAfter({ type: 'setNivel', nivel: 'advanced' }, { type: 'setLoadBands', bands: [{ from: 0, step: 2 }] })
    expect(openOn(storage).restore({ ...EMPTY, settings: theirs }, 'replace')).toEqual({ ok: true })
    expect(openOn(storage).loadAll().settings.progression).toEqual(theirs.progression)
  })

  it('takes the file’s automatic rest switch', () => {
    const storage = filled()
    const theirs = settingsAfter({ type: 'setAutomaticRest', on: false })
    expect(openOn(storage).restore({ ...EMPTY, settings: theirs }, 'replace')).toEqual({ ok: true })
    expect(openOn(storage).loadAll().settings.automaticRest).toBe(false)
  })
})
