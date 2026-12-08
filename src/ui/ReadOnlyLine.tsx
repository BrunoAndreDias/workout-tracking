import type { StoreAccess } from '../modules/sync/sync.ts'
import { Notice } from './Notice.tsx'
import { ReloadButton } from './ReloadButton.tsx'
import { reloadPage } from './reloadPage.ts'
import { SERVER_DOWN, SERVER_ERROR } from '../modules/page-data/pageData.ts'
import { midSentence } from './texts.ts'

const BLOCKED = 'Só leitura: este navegador não deixa o Treino guardar dados'

function NoData({ cause }: { cause: string }) {
  return (
    <Notice tone="error" className="read-only-line">
      {BLOCKED}, e {cause}. Não há dados para mostrar. <ReloadButton className="link-btn" onClick={reloadPage} />
    </Notice>
  )
}

export function ReadOnlyLine({ access }: { access: Exclude<StoreAccess['kind'], 'synced'> }) {
  switch (access) {
    case 'readOnly':
      return (
        <Notice tone="warning" className="read-only-line">
          {BLOCKED}. Vês o que está no servidor, mas não podes alterar nada.
        </Notice>
      )
    case 'serverDown':
      return <NoData cause={midSentence(SERVER_DOWN)} />
    case 'serverBroken':
      return <NoData cause={midSentence(SERVER_ERROR)} />
  }
}
