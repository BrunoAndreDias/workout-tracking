import { useSyncExternalStore } from 'react'
import { subscribeStorageHealth, unreadStores } from '../domain/storageHealth.ts'
import { Notice } from './Notice.tsx'

const reload = () => window.location.reload()

export function ReadOnlyLine() {
  const unread = useSyncExternalStore(subscribeStorageHealth, unreadStores)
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
