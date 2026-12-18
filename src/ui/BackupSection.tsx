import { useId, useReducer, useRef } from 'react'
import type { Outcome } from '../domain/outcome.ts'
import { fail } from '../domain/outcome.ts'
import { parseBackup } from '../modules/storage/session.ts'
import type { ApplyMode } from '../modules/storage/session.ts'
import type { AppData } from '../modules/storage/session.ts'
import { UNCHANGED } from '../modules/storage/storageMessages.ts'
import { backupDialogAfter, IDLE, incomingOf, noticeOf } from './backupDialog.ts'
import { downloadBackup } from './exportFile.ts'
import { describeBackup } from './format.ts'
import { ChevronIcon } from './icons.tsx'
import { Notice } from './Notice.tsx'
import { Panel } from './Panel.tsx'
import { usePageData } from './pageDataContext.ts'
import { reloadPage } from './reloadPage.ts'
import { EXPORT_DATA } from './texts.ts'
import { useCrashOnThrow } from './useCrashOnThrow.ts'

export function BackupSection() {
  const page = usePageData()
  const headingId = useId()
  const noteId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [dialog, send] = useReducer(backupDialogAfter, IDLE)
  const picks = useRef(0)
  const incoming = incomingOf(dialog)
  const notice = noticeOf(dialog)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    picks.current += 1
    const pick = picks.current
    send({ type: 'fileChosen', pick })
    send({ type: 'fileRead', pick, read: await readBackupFile(file) })
  }

  const exportData = useCrashOnThrow(() => {
    send({ type: 'exported', result: downloadBackup(() => page.exportBackup(new Date())) })
  }, undefined)

  const apply = (mode: ApplyMode) => {
    if (!incoming) return
    if (mode === 'replace' && !window.confirm(`Substituir tudo?\n\nVais perder o que tens agora: ${describeBackup(page.stored())}.\nFicas com o que está no ficheiro: ${describeBackup(incoming)}.`)) return
    const result = page.importBackup(incoming, mode)
    if (!result.ok) return send({ type: 'applyRefused', message: result.error })
    reloadPage()
  }

  return (
    <section className="backup" aria-labelledby={headingId}>
      <div className="settings-head">
        <h3 id={headingId} className="settings-title">Dados</h3>
      </div>
      <div className="settings-rows">
        <button type="button" className="settings-row" aria-label={EXPORT_DATA} aria-describedby={noteId} onClick={exportData}>
          <span className="result-main">
            <span className="result-name">{EXPORT_DATA}</span>
            <span id={noteId} className="result-sub">Guarda uma cópia num ficheiro</span>
          </span>
          <ChevronIcon left={false} />
        </button>
        {page.allows.import && (
          <>
            <button type="button" className="settings-row" aria-label="Importar dados" onClick={() => input.current?.click()}>
              <span className="result-main">
                <span className="result-name">Importar dados</span>
              </span>
              <ChevronIcon left={false} />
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
      {notice && <Notice tone="error" className={null}>{notice}</Notice>}
      {incoming && (
        <Panel eyebrow="Importar dados" title="Cópia de segurança" onClose={() => send({ type: 'closed' })} head={null} onEscape={null}>
          <div className="panel-body">
            <p className="backup-summary">{describeBackup(incoming)}</p>
            <p className="hint-text">
              “Juntar” mantém os teus planos de treino, treinos e material; do ficheiro só entram os que ainda não tens. “Substituir tudo” apaga o que tens agora.
            </p>
            {dialog.kind === 'applyFailed' && <Notice tone="error" className={null}>{dialog.message}</Notice>}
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

async function readBackupFile(file: File): Promise<Outcome<AppData>> {
  let text: string
  try {
    text = await file.text()
  } catch (error) {
    console.error('Backup could not read the file', error)
    return fail(`Não foi possível ler o ficheiro. ${UNCHANGED}`)
  }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return fail(`Não foi possível ler o ficheiro: não é um JSON válido. ${UNCHANGED}`)
  }
  return parseBackup(raw)
}
