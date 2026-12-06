import { toIsoDate } from '../domain/dates.ts'
import { DONE, fail } from '../domain/outcome.ts'
import type { Outcome } from '../domain/outcome.ts'
import type { Exported } from '../modules/storage/session.ts'

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export const STORAGE_UNAVAILABLE = 'O armazenamento do navegador não está disponível.'

export function downloadBackup({ file, skipped }: Exported): Outcome<void> {
  const text = JSON.stringify(file, null, 2)
  try {
    download(`treino-${toIsoDate(new Date())}.json`, text)
  } catch (e) {
    console.error(e)
    return fail('Não foi possível exportar os dados.')
  }
  if (skipped.length === 0) return DONE
  return fail(`Não foi possível exportar: ${skipped.join(', ')}. Os dados guardados no navegador não se conseguem ler e ficaram de fora do ficheiro.`)
}
