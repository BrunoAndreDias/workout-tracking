import { afterEach, describe, expect, it, vi } from 'vitest'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { failingStorage } from '../../storage/testing.ts'
import { parseBackup } from '../../storage/session.ts'
import { NOTHING_TO_EXPORT, NOTHING_TO_EXPORT_AFTER_ERROR } from '../pageData.ts'
import { EXERCISES_DOC, openPage, PLANS_DOC, serverWithData } from './fakeBrowser.ts'
import { memoryStoreServer } from '../../store-server/testing.ts'

afterEach(() => vi.restoreAllMocks())

const NOW = new Date('2026-11-02T10:00:00Z')

function backupOf(doc: string) {
  const parsed = parseBackup({ app: 'workout-tracking', version: 1, exportedAt: NOW.toISOString(), stores: { exercises: JSON.parse(EXERCISES_DOC), workoutPlans: JSON.parse(doc) } })
  if (!parsed.ok) throw new Error(parsed.error)
  return parsed.value
}

describe('Backup export', () => {
  it('exports the browser data when synced', async () => {
    const exported = (await openPage(memoryStorage({}), serverWithData())).exportBackup(NOW)
    if (!exported.ok) throw new Error(exported.error)
    expect(exported.value.file.stores.workoutPlans).toEqual(JSON.parse(PLANS_DOC))
  })

  it('exports the server copy it shows when read-only', async () => {
    const exported = (await openPage(null, serverWithData())).exportBackup(NOW)
    if (!exported.ok) throw new Error(exported.error)
    expect(exported.value.file.stores.workoutPlans).toEqual(JSON.parse(PLANS_DOC))
  })

  it('refuses when the server did not answer', async () => {
    const server = serverWithData()
    server.down = true
    expect((await openPage(null, server)).exportBackup(NOW)).toEqual({ ok: false, error: NOTHING_TO_EXPORT })
  })

  it('refuses, naming the error, when the server answered with one', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const server = serverWithData()
    server.broken = true
    expect((await openPage(null, server)).exportBackup(NOW)).toEqual({ ok: false, error: NOTHING_TO_EXPORT_AFTER_ERROR })
  })
})

describe('Backup import', () => {
  it('replaces the Stores when synced', async () => {
    const storage = memoryStorage({})
    const page = await openPage(storage, memoryStoreServer({}))
    expect(page.importBackup(backupOf(PLANS_DOC), 'replace')).toEqual({ ok: true, value: undefined })
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutPlans])).toEqual(JSON.parse(PLANS_DOC))
  })

  it('is refused when read-only, and changes nothing', async () => {
    const server = memoryStoreServer({})
    const page = await openPage(null, server)
    expect(page.importBackup(backupOf(PLANS_DOC), 'merge').ok).toBe(false)
    expect(page.exportable?.getItem(STORE_ADDRESS.workoutPlans)).toBeNull()
    expect(server.saves).toEqual([])
  })

  it('refuses a merge whose Workout Plans clash with the ones it has, and writes no Store', async () => {
    const storage = memoryStorage({})
    const server = serverWithData()
    const page = await openPage(storage, server)
    const before = { ...storage.data }
    const stored = JSON.parse(PLANS_DOC)
    const clashing = JSON.stringify({ ...stored, plans: [{ ...stored.plans[1], id: 'p-file' }], activePlanId: 'p-file' })
    expect(page.importBackup(backupOf(clashing), 'merge')).toEqual({
      ok: false,
      error: 'Não foi possível juntar: os planos de treino do ficheiro entram em conflito com os teus. Não foi alterado nada.',
    })
    expect(storage.data).toEqual(before)
    expect(server.saves).toEqual([])
  })

  it('is refused on a page that failed to read a Store', async () => {
    const storage = failingStorage({})
    storage.failRead(STORE_ADDRESS.equipment, 'always')
    const page = await openPage(storage, memoryStoreServer({}))
    const result = page.importBackup(backupOf(PLANS_DOC), 'replace')
    expect(result.ok).toBe(false)
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBeUndefined()
  })
})
