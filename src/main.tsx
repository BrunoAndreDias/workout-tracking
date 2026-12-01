import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { memoryStorage } from './domain/memoryStorage.ts'
import { defaultStorage, installStorage } from './domain/persistence.ts'
import { readServer, startSync } from './sync.ts'
import type { Connection } from './sync.ts'
import { CrashPage, RootErrorBoundary } from './ui/CrashPage.tsx'

const root = createRoot(document.getElementById('root')!)

async function connect(): Promise<Connection> {
  const storage = defaultStorage()
  if (!storage) {
    const copy = memoryStorage()
    const serverReached = await readServer({ storage: copy, fetch: globalThis.fetch })
    installStorage(copy)
    return { kind: 'readOnly', serverReached }
  }
  const sync = await startSync({ storage })
  installStorage(sync.storage)
  window.addEventListener('online', () => void sync.flush())
  document.addEventListener('visibilitychange', () => void sync.flush())
  return { kind: 'synced', sync }
}

async function start() {
  // The app reads every store synchronously as it first renders, so the server's copies must be in localStorage before.
  // The app's code loads while the stores are on their way.
  const [connection, { default: App }] = await Promise.all([connect(), import('./App.tsx')])
  root.render(
    <StrictMode>
      <RootErrorBoundary>
        <App connection={connection} />
      </RootErrorBoundary>
    </StrictMode>,
  )
}

start().catch((error: unknown) => {
  console.error(error)
  root.render(<CrashPage />)
})
