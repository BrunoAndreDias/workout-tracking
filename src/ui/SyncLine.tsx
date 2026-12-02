import { useSyncExternalStore } from 'react'
import { STORE_NAMES, STORES } from '../domain/stores.ts'
import type { Sync } from '../sync.ts'
import { Notice } from './Notice.tsx'
import { useStorageSession } from './storageSessionContext.ts'

const reload = () => window.location.reload()

function ReloadButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="link-btn" onClick={onClick}>
      Recarregar
    </button>
  )
}

function SyncState({ sync }: { sync: Sync }) {
  const status = useSyncExternalStore(sync.subscribe, sync.status)
  switch (status) {
    case 'connected':
      return null
    case 'offline':
      return (
        <Notice tone="warning" className="sync-line">
          Sem ligação ao servidor. As alterações ficam neste navegador até voltar.
        </Notice>
      )
    case 'refused':
      return (
        <Notice tone="error" className="sync-line">
          O servidor recusou uma alteração. Fica guardada neste navegador. Exporta os dados e recarrega. <ReloadButton onClick={reload} />
        </Notice>
      )
    case 'failed':
      return (
        <Notice tone="error" className="sync-line">
          Um erro do Treino parou o envio das alterações para o servidor. Ficam guardadas neste navegador. Exporta os dados e recarrega. <ReloadButton onClick={reload} />
        </Notice>
      )
    case 'conflict':
      return (
        <Notice tone="error" className="sync-line">
          Os dados mudaram noutro dispositivo.{' '}
          <ReloadButton
            onClick={() => {
              sync.dropConflicts()
              reload()
            }}
          />
        </Notice>
      )
  }
}

/** Says nothing while every change is saved in this browser and reaches the server. */
export function SyncLine({ sync }: { sync: Sync | null }) {
  const { subscribe, storageFull, unreadStores } = useStorageSession()
  const full = useSyncExternalStore(subscribe, storageFull)
  const unread = useSyncExternalStore(subscribe, unreadStores)
  const unreadLabels = STORE_NAMES.filter((name) => unread.includes(STORES[name].key)).map((name) => STORES[name].label)
  return (
    <div className="sync-lines">
      {sync && unreadLabels.length > 0 && (
        <Notice tone="error" className="sync-line">
          Não foi possível ler os dados deste navegador: {unreadLabels.join(', ')}. Para não os apagar, o que mudares aí não fica guardado. <ReloadButton onClick={reload} />
        </Notice>
      )}
      {full && (
        <Notice tone="error" className="sync-line">
          Não foi possível guardar neste navegador: o armazenamento está cheio. Exporta os dados.
        </Notice>
      )}
      {sync && <SyncState sync={sync} />}
    </div>
  )
}
