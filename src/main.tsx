import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { defaultStorage, installStorage } from './modules/storage/currentStorage.ts'
import type { BrowserStorage } from './modules/storage/storageText.ts'
import { createStorageSession } from './modules/storage/session.ts'
import type { StorageSession } from './modules/storage/session.ts'
import { readServerCopy, startSync } from './sync.ts'
import type { Sync } from './sync.ts'
import { CrashPage, RootErrorBoundary } from './ui/CrashPage.tsx'

const container = document.getElementById('root')
if (!container) throw new Error('#root missing')
const root = createRoot(container)

async function openStores(storage: BrowserStorage | null, session: StorageSession): Promise<Sync | null> {
  if (!storage) {
    installStorage(await readServerCopy())
    return null
  }
  const sync = await startSync({ storage, health: session })
  installStorage(sync.storage)
  window.addEventListener('online', () => void sync.flush())
  document.addEventListener('visibilitychange', () => void sync.flush())
  return sync
}

async function start() {
  const session = createStorageSession()
  const [sync, { default: App }] = await Promise.all([openStores(defaultStorage(), session), import('./App.tsx')])
  root.render(
    <StrictMode>
      <RootErrorBoundary>
        <App sync={sync} session={session} />
      </RootErrorBoundary>
    </StrictMode>,
  )
}

start().catch((error: unknown) => {
  console.error('The app failed to start', error)
  root.render(<CrashPage />)
})
