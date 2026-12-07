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
import { useStorageSession } from './storageSessionContext.ts'
import { EXPORT_DATA, NOTHING_TO_EXPORT, NOTHING_TO_EXPORT_AFTER_ERROR } from './texts.ts'
import type { StoreAccess } from '../modules/sync/sync.ts'

export function BackupSection({ access }: { access: StoreAccess['kind'] }) {
  const session = useStorageSession()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [incoming, setIncoming] = useState<AppData | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    let raw: unknown
    try {
      raw = JSON.parse(await file.text())
    } catch {
      setError(`Não foi possível ler o ficheiro: não é um JSON válido. ${UNCHANGED}`)
      return
    }
    const result = parseBackup(raw)
    if (result.ok) setIncoming(result.value)
    else setError(result.error)
  }

  const exportData = () => {
    if (access === 'serverDown') return setError(NOTHING_TO_EXPORT)
    if (access === 'serverBroken') return setError(NOTHING_TO_EXPORT_AFTER_ERROR)
    const exported = downloadBackup(() => session.exportBackup(new Date()))
    setError(exported.ok ? null : exported.error)
  }

  const apply = (mode: ApplyMode) => {
    if (!incoming) return
    if (mode === 'replace' && !window.confirm(`Substituir tudo?\n\nVais perder o que tens agora: ${describeBackup(session.loadAll())}.\nFicas com o que está no ficheiro: ${describeBackup(incoming)}.`)) return
    const result = session.restore(incoming, mode)
    if (!result.ok) return setError(result.error)
    reloadPage()
  }

  return (
    <section className="backup" aria-label="Dados">
      <div className="backup-actions">
        <button type="button" className="secondary" onClick={exportData}>
          {EXPORT_DATA}
        </button>
        {access === 'synced' && (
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
      {error && !incoming && <Notice tone="error">{error}</Notice>}
      {incoming && (
        <Panel eyebrow="Importar dados" title="Cópia de segurança" onClose={() => setIncoming(null)}>
          <div className="panel-body">
            <p className="backup-summary">{describeBackup(incoming)}</p>
            <p className="hint-text">
              “Juntar” mantém os teus planos de treino, treinos e material; do ficheiro só entram os que ainda não tens. “Substituir tudo” apaga o que tens agora.
            </p>
            {error && <Notice tone="error">{error}</Notice>}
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
