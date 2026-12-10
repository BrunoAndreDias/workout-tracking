import { Component, useId, useState } from 'react'
import type { ReactNode } from 'react'
import { succeed } from '../domain/outcome.ts'
import { exportBackupFrom } from '../modules/storage/session.ts'
import type { BrowserStorage } from '../modules/storage/storageText.ts'
import { downloadBackup, EXPORT_FAILED, STORAGE_UNAVAILABLE } from './exportFile.ts'
import { Notice } from './Notice.tsx'
import { ReloadButton } from './ReloadButton.tsx'
import { reloadPage } from './reloadPage.ts'
import { EXPORT_DATA } from './texts.ts'

export function CrashPage({ storage }: { storage: BrowserStorage | null }) {
  const titleId = useId()
  const [problem, setProblem] = useState<string | null>(null)

  const exportData = () => {
    if (!storage) return setProblem(STORAGE_UNAVAILABLE)
    try {
      const exported = downloadBackup(() => succeed(exportBackupFrom(storage, new Date())))
      setProblem(exported.ok ? null : exported.error)
    } catch (error) {
      console.error('The crash page could not export the backup', error)
      setProblem(EXPORT_FAILED)
    }
  }

  return (
    <main className="crash" aria-labelledby={titleId}>
      <h1 id={titleId} className="crash-title">
        Algo correu mal no Treino.
      </h1>
      <p>Os teus dados continuam neste navegador.</p>
      <div className="crash-actions">
        <button type="button" className="secondary" onClick={exportData}>
          {EXPORT_DATA}
        </button>
        <ReloadButton className="primary" onClick={reloadPage} />
      </div>
      {problem && <Notice tone="error" className={null}>{problem}</Notice>}
    </main>
  )
}

export class RootErrorBoundary extends Component<{ storage: BrowserStorage | null; children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false }

  static getDerivedStateFromError() {
    return { crashed: true }
  }

  render() {
    return this.state.crashed ? <CrashPage storage={this.props.storage} /> : this.props.children
  }
}
