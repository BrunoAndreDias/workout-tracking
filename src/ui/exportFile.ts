import { toIsoDate } from '../domain/dates.ts'
import { DONE, fail } from '../domain/outcome.ts'
import type { Outcome } from '../domain/outcome.ts'
import { STORE_ADDRESS } from '../modules/storage/addresses.ts'
import type { StorageSession } from '../modules/storage/session.ts'

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export const STORAGE_UNAVAILABLE = 'O armazenamento do navegador não está disponível.'

export function downloadBackup(session: Pick<StorageSession, 'exportBackup' | 'storeLabel'>): Outcome<void> {
  const { file, skipped } = session.exportBackup()
  const text = JSON.stringify(file, null, 2)
  try {
    download(`treino-${toIsoDate(new Date())}.json`, text)
  } catch {
    return fail('Não foi possível exportar os dados.')
  }
  if (skipped.length === 0) return DONE
  return fail(`Não foi possível exportar: ${skipped.map((name) => session.storeLabel(STORE_ADDRESS[name])).join(', ')}. Os dados guardados no navegador não se conseguem ler e ficaram de fora do ficheiro.`)
}
