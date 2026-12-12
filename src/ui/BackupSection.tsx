import { useRef, useState } from 'react'
import { parseBackup } from '../modules/storage/session.ts'
import type { ApplyMode } from '../modules/storage/session.ts'
import type { AppData } from '../modules/storage/session.ts'
import { UNCHANGED } from '../modules/storage/storageMessages.ts'
import { downloadBackup } from './exportFile.ts'
import { describeBackup } from './format.ts'
import { Notice } from './Notice.tsx'
import { Panel } from './Panel.tsx'
import { reloadPage } from './reloadPage.ts'
import { EXPORT_DATA } from './texts.ts'
import { useCrashOnThrow } from './useCrashOnThrow.ts'
import type { PageData } from '../modules/page-data/pageData.ts'

export function BackupSection({ page }: { page: PageData }) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [incoming, setIncoming] = useState<AppData | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    let text: string
    try {
      text = await file.text()
    } catch (error) {
      console.error('Backup could not read the file', error)
      setError(`Não foi possível ler o ficheiro. ${UNCHANGED}`)
      return
    }
    let raw: unknown
    try {
      raw = JSON.parse(text)
    } catch {
      setError(`Não foi possível ler o ficheiro: não é um JSON válido. ${UNCHANGED}`)
      return
    }
    const result = parseBackup(raw)
    if (result.ok) setIncoming(result.value)
    else setError(result.error)
  }

  const exportData = useCrashOnThrow(() => {
    const exported = downloadBackup(() => page.exportBackup(new Date()))
    setError(exported.ok ? null : exported.error)
  }, undefined)

  const apply = (mode: ApplyMode) => {
    if (!incoming) return
    if (mode === 'replace' && !window.confirm(`Substituir tudo?\n\nVais perder o que tens agora: ${describeBackup(page.stored())}.\nFicas com o que está no ficheiro: ${describeBackup(incoming)}.`)) return
    const result = page.importBackup(incoming, mode)
    if (!result.ok) return setError(result.error)
    reloadPage()
  }

  return (
    <section className="backup" aria-label="Dados">
      <div className="backup-actions">
        <button type="button" className="secondary" onClick={exportData}>
          {EXPORT_DATA}
        </button>
        {page.allows.import && (
          <>
            <button type="button" className="secondary" onClick={() => input.current?.click()}>
              Importar dados
            </button>
            <input
              ref={input}
              type="file"
              accept=".json,application/json"
              hidden
              aria-label="Ficheiro de dados"
              onChange={(e) => {
                void onFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </>
        )}
      </div>
      {error && !incoming && <Notice tone="error" className={null}>{error}</Notice>}
      {incoming && (
        <Panel eyebrow="Importar dados" title="Cópia de segurança" onClose={() => setIncoming(null)} head={null} onEscape={null}>
          <div className="panel-body">
            <p className="backup-summary">{describeBackup(incoming)}</p>
            <p className="hint-text">
              “Juntar” mantém os teus planos de treino, treinos e material; do ficheiro só entram os que ainda não tens. “Substituir tudo” apaga o que tens agora.
            </p>
            {error && <Notice tone="error" className={null}>{error}</Notice>}
          </div>
          <div className="panel-foot form-actions">
            <button type="button" className="primary" onClick={() => apply('merge')}>
              Juntar aos meus dados
            </button>
            <button type="button" className="secondary" onClick={() => apply('replace')}>
              Substituir tudo
            </button>
          </div>
        </Panel>
      )}
    </section>
  )
}
