import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { memoryStorage } from './modules/storage/memoryStorage.ts'
import type { BrowserStorage } from './modules/storage/storageText.ts'
import { createStorageSession } from './modules/storage/session.ts'
import { createStorageWarning } from './modules/storage/warning.ts'
import type { StorageReport } from './modules/storage/warning.ts'
import { readServerCopy, startSync, SYNC_TIMINGS } from './modules/sync/sync.ts'
import type { StoreAccess } from './modules/sync/sync.ts'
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

async function openStores(warning: StorageReport): Promise<{ access: StoreAccess; storage: BrowserStorage; exportable: BrowserStorage | null }> {
  const storage = browserStorage()
  if (!storage) {
    const copy = await readServerCopy(globalThis.fetch, SYNC_TIMINGS.pullTimeoutMs)
    switch (copy.kind) {
      case 'unreachable':
        return { access: { kind: 'serverDown' }, storage: memoryStorage(), exportable: null }
      case 'broken':
        console.error('Reading the server copy failed: the server answered with an error', copy.status)
        return { access: { kind: 'serverBroken' }, storage: memoryStorage(), exportable: null }
      case 'read':
        return { access: { kind: 'readOnly' }, storage: copy.storage, exportable: copy.storage }
    }
  }
  const sync = await startSync({ storage, warning, fetch: globalThis.fetch, ...SYNC_TIMINGS })
  window.addEventListener('online', () => void sync.flush())
  document.addEventListener('visibilitychange', () => void sync.flush())
  return { access: { kind: 'synced', sync }, storage: sync.storage, exportable: sync.storage }
}

async function start() {
  const warning = createStorageWarning()
  let crashStorage: () => BrowserStorage | null = browserStorage
  try {
    const stores = openStores(warning).then((got) => {
      crashStorage = () => got.exportable
      return got
    })
    const [{ access, storage, exportable }, { default: App }] = await Promise.all([stores, import('./App.tsx')])
    root.render(
      <StrictMode>
        <RootErrorBoundary storage={exportable}>
          <App access={access} session={createStorageSession(storage, warning)} />
        </RootErrorBoundary>
      </StrictMode>,
    )
  } catch (error) {
    console.error('The app failed to start', error)
    root.render(<CrashPage storage={crashStorage()} />)
  }
}

void start()
