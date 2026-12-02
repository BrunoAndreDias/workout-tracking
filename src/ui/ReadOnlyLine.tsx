import { useSyncExternalStore } from 'react'
import { Notice } from './Notice.tsx'
import { useStorageSession } from './storageSessionContext.ts'

const reload = () => window.location.reload()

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
      <button type="button" className="link-btn" onClick={reload}>
        Recarregar
      </button>
    </Notice>
  )
}
