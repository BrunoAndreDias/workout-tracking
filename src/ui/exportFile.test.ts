import { afterEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../domain/memoryStorage.ts'
import { downloadBackup, exportProblem } from './exportFile.ts'

describe('export result', () => {
  it('says nothing when every store went into the file', () => {
    expect(exportProblem({ ok: true, skipped: [] })).toBeNull()
  })

  it('names each store left out of the file', () => {
    expect(exportProblem({ ok: true, skipped: ['workoutPlans', 'equipment'] })).toBe(
      'Não foi possível exportar: planos de treino, material. Os dados guardados no navegador não se conseguem ler e ficaram de fora do ficheiro.',
    )
  })

  it('shows the failure of an export that threw', () => {
    expect(exportProblem({ ok: false, error: 'Não foi possível exportar os dados.' })).toBe('Não foi possível exportar os dados.')
  })
})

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
    expect(downloadBackup(memoryStorage())).toEqual({ ok: true, skipped: [] })
    expect(click).toHaveBeenCalledOnce()
  })
})
