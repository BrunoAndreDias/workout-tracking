import { memoryStorage } from '../../storage/memoryStorage.ts'
import type { BrowserStorage } from '../../storage/storageText.ts'
import type { StorageReport } from '../../storage/warning.ts'
import { readServerCopy, startSync } from '../../sync/sync.ts'
import type { StoreAccess, SYNC_TIMINGS } from '../../sync/sync.ts'
import type { StoreServer } from '../../store-server/storeServer.ts'

export interface Browser {
  readonly storage: BrowserStorage | null
  readonly server: StoreServer
  readonly timings: typeof SYNC_TIMINGS
  readonly window: EventTarget
  readonly document: EventTarget
  readonly afterPaint: (run: () => void) => void
  readonly onExportable: (storage: BrowserStorage | null) => void
}

interface Opened {
  readonly access: StoreAccess
  readonly storage: BrowserStorage
  readonly exportable: BrowserStorage | null
}

export async function openAccess(browser: Browser, warning: StorageReport): Promise<Opened> {
  if (!browser.storage) {
    const copy = await readServerCopy(browser.server)
    switch (copy.kind) {
      case 'unreachable':
        return { access: { kind: 'serverDown' }, storage: memoryStorage({}), exportable: null }
      case 'broken':
        console.error('Reading the server copy failed: the server answered with an error', copy.status)
        return { access: { kind: 'serverBroken' }, storage: memoryStorage({}), exportable: null }
      case 'read':
        return { access: { kind: 'readOnly' }, storage: copy.storage, exportable: copy.storage }
    }
  }
  const sync = await startSync({ storage: browser.storage, warning, server: browser.server, ...browser.timings })
  browser.window.addEventListener('online', () => void sync.flush())
  browser.document.addEventListener('visibilitychange', () => void sync.flush())
  return { access: { kind: 'synced', sync }, storage: sync.storage, exportable: sync.storage }
}
