import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { browserStorageOf } from './modules/storage/storageText.ts'
import type { BrowserStorage } from './modules/storage/storageText.ts'
import { createStorageWarning } from './modules/storage/warning.ts'
import { openPageData } from './modules/page-data/pageData.ts'
import { SYNC_TIMINGS } from './modules/sync/sync.ts'
import { httpStoreServer, STORE_TIMEOUTS } from './modules/store-server/storeServer.ts'
import { CrashPage, RootErrorBoundary } from './ui/CrashPage.tsx'

const container = document.getElementById('root')
if (!container) throw new Error('#root missing')
const root = createRoot(container)

const browserStorage = (): BrowserStorage | null => browserStorageOf(globalThis)

async function start() {
  let crashStorage: () => BrowserStorage | null = browserStorage
  try {
    const opening = openPageData(
      {
        storage: browserStorage(),
        server: httpStoreServer({ fetch: globalThis.fetch, origin: null, ...STORE_TIMEOUTS }),
        timings: SYNC_TIMINGS,
        window,
        document,
        afterPaint: (run) => {
          requestAnimationFrame(() => setTimeout(run))
          setTimeout(run, 1000)
        },
        onExportable: (exportable) => (crashStorage = () => exportable),
      },
      createStorageWarning(),
    )
    const [page, { default: App }] = await Promise.all([opening, import('./App.tsx')])
    root.render(
      <StrictMode>
        <RootErrorBoundary storage={page.exportable}>
          <App page={page} />
        </RootErrorBoundary>
      </StrictMode>,
    )
  } catch (error) {
    console.error('The app failed to start', error)
    root.render(<CrashPage storage={crashStorage()} />)
  }
}

void start()
