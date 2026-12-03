import { afterEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../modules/storage/memoryStorage.ts'
import { STORE_ADDRESS } from '../modules/storage/addresses.ts'
import { createStorageSession } from '../modules/storage/session.ts'
import type { BrowserStorage } from '../modules/storage/storageText.ts'
import { createStorageHealth } from '../modules/storage/warning.ts'
import { downloadBackup } from './exportFile.ts'

const sessionOn = (storage: BrowserStorage) => createStorageSession(storage, createStorageHealth())

describe('downloading a Backup', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reports a download the browser refuses as a failed export', () => {
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(downloadBackup(sessionOn(memoryStorage()))).toEqual({ ok: false, error: 'Não foi possível exportar os dados.' })
  })

  it('clicks a link to the file once the browser takes it', () => {
    const click = vi.fn()
    vi.stubGlobal('document', { createElement: () => ({ click }) })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup')
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined)
    expect(downloadBackup(sessionOn(memoryStorage()))).toEqual({ ok: true, value: undefined })
    expect(click).toHaveBeenCalledOnce()
  })

  it('downloads the rest and names each store it left out because the browser cannot read it', () => {
    vi.stubGlobal('document', { createElement: () => ({ click: vi.fn() }) })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup')
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined)
    const storage = memoryStorage({ [STORE_ADDRESS.workoutPlans]: '{nope', [STORE_ADDRESS.equipment]: '{nope' })
    expect(downloadBackup(sessionOn(storage))).toEqual({
      ok: false,
      error: 'Não foi possível exportar: planos de treino, material. Os dados guardados no navegador não se conseguem ler e ficaram de fora do ficheiro.',
    })
  })
})
