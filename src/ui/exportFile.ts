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

const EXPORT_FAILED = 'Não foi possível exportar os dados.'

export function downloadBackup(exporting: () => Outcome<Exported>): Outcome<void> {
  let exported: Outcome<Exported>
  try {
    exported = exporting()
  } catch (error) {
    console.error('Export could not build the backup', error)
    return fail(EXPORT_FAILED)
  }
  if (!exported.ok) return exported
  const { file, skipped } = exported.value
  const text = JSON.stringify(file, null, 2)
  try {
    download(`treino-${toIsoDate(new Date())}.json`, text)
  } catch (error) {
    console.error('Export could not download the backup', error)
    return fail(EXPORT_FAILED)
  }
  if (skipped.length === 0) return DONE
  return fail(`Não foi possível exportar: ${skipped.join(', ')}. Os dados guardados no navegador não se conseguem ler e ficaram de fora do ficheiro.`)
}
