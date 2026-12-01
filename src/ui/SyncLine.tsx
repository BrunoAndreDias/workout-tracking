import { useSyncExternalStore } from 'react'
import { storageFull, storageUnreadable, subscribeStorageHealth } from '../domain/storageHealth.ts'
import type { Connection, Sync } from '../sync.ts'
import { Notice } from './Notice.tsx'

const reloadButton = (
  <button type="button" className="link-btn" onClick={() => window.location.reload()}>
    Recarregar
  </button>
)

function ReadOnlyLine({ serverReached }: { serverReached: boolean }) {
  if (serverReached) {
    return (
      <Notice tone="warning" className="sync-line">
        Este navegador não deixa o Treino guardar dados. Estás a ver os dados do servidor só para leitura.
      </Notice>
    )
  }
  return (
    <Notice tone="error" className="sync-line">
      Este navegador não deixa o Treino guardar dados, e o servidor não respondeu. Não há dados para mostrar.
    </Notice>
  )
}

function SyncState({ sync }: { sync: Sync }) {
  const status = useSyncExternalStore(sync.subscribe, sync.status)
  if (status === 'connected') return null
  if (status === 'offline') {
    return (
      <Notice tone="warning" className="sync-line">
        Sem ligação ao servidor. As alterações ficam neste navegador até voltar.
      </Notice>
    )
  }
  if (status === 'refused') {
    return (
      <Notice tone="error" className="sync-line">
        O servidor recusou uma alteração. Fica guardada neste navegador. Exporta os dados e recarrega. {reloadButton}
      </Notice>
    )
  }
  return (
    <Notice tone="error" className="sync-line">
      Os dados mudaram noutro dispositivo.{' '}
      <button
        type="button"
        className="link-btn"
        onClick={() => {
          sync.dropConflicts()
          window.location.reload()
        }}
      >
        Recarregar
      </button>
    </Notice>
  )
}

export function SyncLine({ connection }: { connection: Connection }) {
  const full = useSyncExternalStore(subscribeStorageHealth, storageFull)
  const unreadable = useSyncExternalStore(subscribeStorageHealth, storageUnreadable)
  return (
    <div className="sync-lines">
      {unreadable && (
        <Notice tone="error" className="sync-line">
          Não foi possível ler os dados guardados neste navegador, e as alterações não ficam guardadas. {reloadButton}
        </Notice>
      )}
      {full && (
        <Notice tone="error" className="sync-line">
          Não foi possível guardar neste navegador: o armazenamento está cheio. Exporta os dados.
        </Notice>
      )}
      {connection.kind === 'synced' ? <SyncState sync={connection.sync} /> : <ReadOnlyLine serverReached={connection.serverReached} />}
    </div>
  )
}
