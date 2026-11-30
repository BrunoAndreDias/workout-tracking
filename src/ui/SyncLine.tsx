import { useSyncExternalStore } from 'react'
import { storageFull, subscribeStorageHealth, unreadStores } from '../domain/storageHealth.ts'
import { STORE_NAMES, STORES } from '../domain/stores.ts'
import type { Sync } from '../sync.ts'
import { Notice } from './Notice.tsx'

const noSync = () => () => {}
const connected = () => 'connected' as const

function SyncState({ sync }: { sync: Sync | null }) {
  const status = useSyncExternalStore(sync?.subscribe ?? noSync, sync?.status ?? connected)
  if (!sync || status === 'connected') return null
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
        O servidor recusou uma alteração. Fica guardada neste navegador. Exporta os dados e recarrega.{' '}
        <button type="button" className="link-btn" onClick={() => window.location.reload()}>
          Recarregar
        </button>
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

/** Says nothing while every change is saved in this browser and reaches the server. */
export function SyncLine({ sync }: { sync: Sync | null }) {
  const full = useSyncExternalStore(subscribeStorageHealth, storageFull)
  const unread = useSyncExternalStore(subscribeStorageHealth, unreadStores)
  const unreadLabels = STORE_NAMES.filter((name) => unread.includes(STORES[name].key)).map((name) => STORES[name].label)
  return (
    <div className="sync-lines">
      {sync && unreadLabels.length > 0 && (
        <Notice tone="error" className="sync-line">
          Não foi possível ler os dados deste navegador: {unreadLabels.join(', ')}. Para não os apagar, o que mudares aí não fica guardado.{' '}
          <button type="button" className="link-btn" onClick={() => window.location.reload()}>
            Recarregar
          </button>
        </Notice>
      )}
      {full && (
        <Notice tone="error" className="sync-line">
          Não foi possível guardar neste navegador: o armazenamento está cheio. Exporta os dados.
        </Notice>
      )}
      <SyncState sync={sync} />
    </div>
  )
}
