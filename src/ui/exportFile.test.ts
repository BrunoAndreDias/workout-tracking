import { afterEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../modules/storage/memoryStorage.ts'
import { STORE_ADDRESS } from '../modules/storage/addresses.ts'
import { exportBackupFrom } from '../modules/storage/session.ts'
import { downloadBackup } from './exportFile.ts'
import { fail, succeed } from '../domain/outcome.ts'

describe('downloading a Backup', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reports a download the browser refuses as a failed export', () => {
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(downloadBackup(() => succeed(exportBackupFrom(memoryStorage(), new Date())))).toEqual({ ok: false, error: 'Não foi possível exportar os dados.' })
  })

  it('refuses the whole export and logs when building the Backup throws', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const exporting = () => {
      throw new TypeError('parser bug')
    }
    expect(downloadBackup(exporting)).toEqual({ ok: false, error: 'Não foi possível exportar os dados.' })
    expect(log).toHaveBeenCalledWith('Export could not build the backup', expect.any(TypeError))
    log.mockRestore()
  })

  it('clicks a link to the file once the browser takes it', () => {
    const click = vi.fn()
    vi.stubGlobal('document', { createElement: () => ({ click }) })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup')
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined)
    expect(downloadBackup(() => succeed(exportBackupFrom(memoryStorage(), new Date())))).toEqual({ ok: true, value: undefined })
    expect(click).toHaveBeenCalledOnce()
  })

  it('downloads the rest and names each store it left out because the browser cannot read it', () => {
    vi.stubGlobal('document', { createElement: () => ({ click: vi.fn() }) })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup')
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined)
    const storage = memoryStorage({ [STORE_ADDRESS.workoutPlans]: '{nope', [STORE_ADDRESS.equipment]: '{nope' })
    expect(downloadBackup(() => succeed(exportBackupFrom(storage, new Date())))).toEqual({
      ok: false,
      error: 'Não foi possível exportar: planos de treino, material. Os dados guardados no navegador não se conseguem ler e ficaram de fora do ficheiro.',
    })
  })

  it('passes on a refusal without downloading anything', () => {
    const create = vi.spyOn(URL, 'createObjectURL')
    expect(downloadBackup(() => fail('nada'))).toEqual({ ok: false, error: 'nada' })
    expect(create).not.toHaveBeenCalled()
  })
})
