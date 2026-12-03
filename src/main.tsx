import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { defaultStorage, installStorage } from './domain/persistence.ts'
import type { BrowserStorage } from './domain/persistence.ts'
import { createStorageSession } from './domain/storageSession.ts'
import type { StorageSession } from './domain/storageSession.ts'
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
  // The app reads every store synchronously as it first renders, so the server's copies must be in localStorage before.
  // The app's code loads while the stores are on their way.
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
