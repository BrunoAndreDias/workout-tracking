import { useSyncExternalStore } from 'react'
import { Notice } from './Notice.tsx'
import { ReloadButton } from './ReloadButton.tsx'
import { reloadPage } from './reloadPage.ts'
import { useStorageSession } from './storageSessionContext.ts'

export function ReadOnlyLine() {
  const { subscribe, unreadStores } = useStorageSession()
  const unread = useSyncExternalStore(subscribe, unreadStores)
  if (unread.length === 0) {
    return (
      <Notice tone="warning" className="read-only-line">
        Só leitura: este navegador não deixa o Treino guardar dados. Vês o que está no servidor, mas não podes alterar nada.
      </Notice>
    )
  }
  return (
    <Notice tone="error" className="read-only-line">
      Só leitura: este navegador não deixa o Treino guardar dados, e o servidor não respondeu. Não há dados para mostrar.{' '}
      <ReloadButton className="link-btn" onClick={reloadPage} />
    </Notice>
  )
}
