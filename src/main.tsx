import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import type { BrowserStorage } from './modules/storage/storageText.ts'
import { createStorageSession } from './modules/storage/session.ts'
import { createStorageWarning } from './modules/storage/warning.ts'
import type { StorageReport } from './modules/storage/warning.ts'
import { readServerCopy, startSync } from './modules/sync/sync.ts'
import type { Sync } from './modules/sync/sync.ts'
import { CrashPage, RootErrorBoundary } from './ui/CrashPage.tsx'

const container = document.getElementById('root')
if (!container) throw new Error('#root missing')
const root = createRoot(container)

function browserStorage(): BrowserStorage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

async function openStores(warning: StorageReport): Promise<{ sync: Sync | null; storage: BrowserStorage }> {
  const storage = browserStorage()
  if (!storage) return { sync: null, storage: await readServerCopy() }
  const sync = await startSync({ storage, warning })
  window.addEventListener('online', () => void sync.flush())
  document.addEventListener('visibilitychange', () => void sync.flush())
  return { sync, storage: sync.storage }
}

async function start() {
  const warning = createStorageWarning()
  let opened: BrowserStorage | null = null
  try {
    const stores = openStores(warning).then((got) => {
      opened = got.storage
      return got
    })
    const [{ sync, storage }, { default: App }] = await Promise.all([stores, import('./App.tsx')])
    root.render(
      <StrictMode>
        <RootErrorBoundary storage={storage}>
          <App sync={sync} session={createStorageSession(storage, warning)} />
        </RootErrorBoundary>
      </StrictMode>,
    )
  } catch (error) {
    console.error('The app failed to start', error)
    root.render(<CrashPage storage={opened ?? browserStorage()} />)
  }
}

void start()
