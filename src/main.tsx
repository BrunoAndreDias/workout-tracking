import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { defaultStorage, installStorage } from './domain/persistence.ts'
import type { BrowserStorage } from './domain/persistence.ts'
import { readServerCopy, startSync } from './sync.ts'
import type { Sync } from './sync.ts'
import { CrashPage, RootErrorBoundary } from './ui/CrashPage.tsx'

const root = createRoot(document.getElementById('root')!)

async function openStores(storage: BrowserStorage | null): Promise<Sync | null> {
  if (!storage) {
    installStorage(await readServerCopy(fetch, 4000))
    return null
  }
  const sync = await startSync({ storage })
  installStorage(sync.storage)
  window.addEventListener('online', () => void sync.flush())
  document.addEventListener('visibilitychange', () => void sync.flush())
  return sync
}

async function start() {
  // The app reads every store synchronously as it first renders, so the server's copies must be in localStorage before.
  // The app's code loads while the stores are on their way.
  const [sync, { default: App }] = await Promise.all([openStores(defaultStorage()), import('./App.tsx')])
  root.render(
    <StrictMode>
      <RootErrorBoundary>
        <App sync={sync} />
      </RootErrorBoundary>
    </StrictMode>,
  )
}

start().catch((error: unknown) => {
  console.error(error)
  root.render(<CrashPage />)
})
