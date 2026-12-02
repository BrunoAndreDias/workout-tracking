import { afterEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../domain/memoryStorage.ts'
import { STORES } from '../domain/stores.ts'
import { downloadBackup } from './exportFile.ts'

describe('downloading a Backup', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('reports a download the browser refuses as a failed export', () => {
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(downloadBackup(memoryStorage())).toEqual({ ok: false, error: 'Não foi possível exportar os dados.' })
  })

  it('clicks a link to the file once the browser takes it', () => {
    const click = vi.fn()
    vi.stubGlobal('document', { createElement: () => ({ click }) })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup')
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined)
    expect(downloadBackup(memoryStorage())).toEqual({ ok: true, value: undefined })
    expect(click).toHaveBeenCalledOnce()
  })

  it('downloads the rest and names each store it left out because the browser cannot read it', () => {
    vi.stubGlobal('document', { createElement: () => ({ click: vi.fn() }) })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup')
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined)
    const storage = memoryStorage({ [STORES.workoutPlans.key]: '{nope', [STORES.equipment.key]: '{nope' })
    expect(downloadBackup(storage)).toEqual({
      ok: false,
      error: 'Não foi possível exportar: planos de treino, material. Os dados guardados no navegador não se conseguem ler e ficaram de fora do ficheiro.',
    })
  })
})
