import { Component, useState } from 'react'
import type { ReactNode } from 'react'
import { createStorageSession } from '../modules/storage/session.ts'
import type { BrowserStorage } from '../modules/storage/storageText.ts'
import { createStorageHealth } from '../modules/storage/warning.ts'
import { downloadBackup, STORAGE_UNAVAILABLE } from './exportFile.ts'
import { Notice } from './Notice.tsx'

export function CrashPage({ storage }: { storage: BrowserStorage | null }) {
  const [problem, setProblem] = useState<string | null>(null)

  const exportData = () => {
    if (!storage) return setProblem(STORAGE_UNAVAILABLE)
    const exported = downloadBackup(createStorageSession(storage, createStorageHealth()))
    setProblem(exported.ok ? null : exported.error)
  }

  return (
    <main className="crash" aria-labelledby="crash-title">
      <h1 id="crash-title" className="crash-title">
        Algo correu mal no Treino.
      </h1>
      <p>Os teus dados continuam neste navegador.</p>
      <div className="crash-actions">
        <button type="button" className="secondary" onClick={exportData}>
          Exportar dados
        </button>
        <button type="button" className="primary" onClick={() => window.location.reload()}>
          Recarregar
        </button>
      </div>
      {problem && <Notice tone="error">{problem}</Notice>}
    </main>
  )
}

export class RootErrorBoundary extends Component<{ storage: BrowserStorage; children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false }

  static getDerivedStateFromError() {
    return { crashed: true }
  }

  render() {
    return this.state.crashed ? <CrashPage storage={this.props.storage} /> : this.props.children
  }
}
