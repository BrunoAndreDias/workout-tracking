import { useSyncExternalStore } from 'react'
import { STORE_ADDRESSES } from '../modules/storage/addresses.ts'
import { NO_SPACE, UNREAD_BROWSER } from '../modules/storage/storageMessages.ts'
import type { Sync } from '../modules/sync/sync.ts'
import { Notice } from './Notice.tsx'
import { ReloadButton } from './ReloadButton.tsx'
import { reloadPage } from './reloadPage.ts'
import { useStorageSession } from './storageSessionContext.ts'
import { SERVER_ERROR } from '../modules/page-data/pageData.ts'
import { NO_SERVER } from './texts.ts'

const EXPORT = 'Exporta os dados'

function SyncState({ sync }: { sync: Sync }) {
  const status = useSyncExternalStore(sync.subscribe, sync.status)
  switch (status) {
    case 'connected':
      return null
    case 'offline':
      return (
        <Notice tone="warning" className="sync-line">
          {NO_SERVER} As alterações ficam neste navegador até voltar.
        </Notice>
      )
    case 'broken':
      return (
        <Notice tone="error" className="sync-line">
          {SERVER_ERROR}. As alterações ficam neste navegador, e o Treino tenta outra vez a cada minuto.
        </Notice>
      )
    case 'refused':
      return (
        <Notice tone="error" className="sync-line">
          O servidor recusou uma alteração. Fica guardada neste navegador. {EXPORT} e recarrega. <ReloadButton className="link-btn" onClick={reloadPage} />
        </Notice>
      )
    case 'failed':
      return (
        <Notice tone="error" className="sync-line">
          Um erro do Treino parou o envio das alterações para o servidor. Ficam guardadas neste navegador. {EXPORT} e recarrega. <ReloadButton className="link-btn" onClick={reloadPage} />
        </Notice>
      )
    case 'conflict':
      return (
        <Notice tone="error" className="sync-line">
          Os dados mudaram noutro dispositivo.{' '}
          <ReloadButton
            className="link-btn"
            onClick={() => {
              sync.dropConflicts()
              reloadPage()
            }}
          />
        </Notice>
      )
  }
}

export function SyncLine({ sync }: { sync: Sync | null }) {
  const { subscribe, storageFull, unreadStores, storeLabel } = useStorageSession()
  const full = useSyncExternalStore(subscribe, storageFull)
  const unread = useSyncExternalStore(subscribe, unreadStores)
  const unreadLabels = STORE_ADDRESSES.filter((address) => unread.includes(address)).map(storeLabel)
  return (
    <div className="sync-lines">
      {unreadLabels.length > 0 && (
        <Notice tone="error" className="sync-line">
          {UNREAD_BROWSER}: {unreadLabels.join(', ')}. Para não os apagar, o que mudares aí não fica guardado. <ReloadButton className="link-btn" onClick={reloadPage} />
        </Notice>
      )}
      {full && (
        <Notice tone="error" className="sync-line">
          Não foi possível guardar: {NO_SPACE}. {EXPORT}.
        </Notice>
      )}
      {sync && <SyncState sync={sync} />}
    </div>
  )
}
