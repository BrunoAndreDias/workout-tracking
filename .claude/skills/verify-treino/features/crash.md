# Crash page

When the app fails to start, a render throws, or saving a store as the app runs throws in the app's own code, the page shows `Algo correu mal no Treino.` and `Os teus dados continuam neste navegador.` instead of a blank page, with `Exportar dados` and `Recarregar`. `Exportar dados` reads the stores straight from localStorage, without the app's state, and downloads the same `treino-YYYY-MM-DD.json` Backup as the normal export. Page Data rewrites a Store of an older version at the current version as it opens, before the app's code loads, so a failed start exports that Store rewritten. In a browser that blocks its storage, it exports the server's copy the read-only page showed; when the server did not answer either, it downloads nothing and says `O armazenamento do navegador não está disponível.` (role `alert`).

## Sub-features

- `crash-start` shows the crash page when starting fails: the sync start, loading the app's code (`main.tsx`), or a store's parser throwing while Page Data opens the stores (a bug: no stored document can cause it, so only unit tests drive it).
- `crash-render` shows it when any component throws while rendering (`RootErrorBoundary`).
- `crash-save` shows it when saving a store after a change throws in the app's own code, such as its serialiser, instead of the storage-full line. Page Data saves after the paint, on `pagehide` and on `visibilitychange`, outside any render; it keeps the error and tells its listeners, and `<App>` rethrows it while rendering, so the boundary catches it. Only `getItem`, `setItem` and the copy kept before a replace count as the storage refusing, and only when they throw a `DOMException`. `e2e/crash.mjs` drives it with a `setItem` that throws a `TypeError`; `src/modules/storage/tests/stores.test.ts` covers the storage side. Applying a Backup that hits such a bug puts the stores back and shows no crash page (`backup.md`).
- `crash-export` downloads the Backup from localStorage. A store left out shows the same inline `alert` as the export in `Dados` of Definições (`backup.md`). An export that throws, the download or a bug such as a parser or a storage read throwing anything but a `DOMException`, is logged and shows `Não foi possível exportar os dados.`: the crash page is the way out, so a bug there does not crash again.
- `crash-export-bug` shows the crash page when the export in `Dados` throws in the app's own code, instead of an export message.
- `crash-reload` reloads the page.

## How to get to it (user POV)

- Only when something breaks. There is no way to open it on purpose.

## Driving it with session.mjs

Preconditions: a fresh `openApp`, or a server seeded with `e2e/fixtures/treino-backup.json`'s stores. Faults are injected through Playwright routes, never a hook in the app.

- **Failed start.** `openApp` has already loaded the app, so add `page.route('**/src/App.tsx*', (r) => r.abort())`, then `page.reload()` and wait for the heading `Algo correu mal no Treino.`.
- **Render throws.** `page.route('**/src/ui/SyncLine.tsx*', (r) => r.fulfill({ contentType: 'text/javascript', body: "export function SyncLine() { throw new Error('x') }" }))` and reload: the same heading shows.
- **Export.** `app.download(page.getByRole('button', { name: 'Exportar dados' }))`: `treino-<today>.json`, and its `stores` equal what the server held. `e2e/crash.mjs` drives all of this, but not the skipped store.
- **Skipped store.** `seedRefused(APP_URL, 'equipment', { version: 999 }, STORED_RULES.unknownVersion)` from `e2e/_driver.mjs`, then the failed start and `Exportar dados`: `getByRole('alert')` reads `Não foi possível exportar: material. Os dados guardados no navegador não se conseguem ler e ficaram de fora do ficheiro.`, and the file has no `equipment`.
- **Failed export.** The driver's `failExport(page)`, then `Exportar dados`: `getByRole('alert')` reads `Não foi possível exportar os dados.` The fault logs `Error: export test`: pass `/Error: export test/` in `expectErrors`. `e2e/crash.mjs` drives this.
- **Export bug.** On the loaded app, `page.evaluate(() => { Storage.prototype.getItem = () => { throw new TypeError('export bug') } })`, then `Exportar dados` in `Dados` (open `Definições` first): the crash page shows. Its `Exportar dados` then shows `Não foi possível exportar os dados.` Put `getItem` back before `Recarregar`. Pass `/export bug/` in `expectErrors`. `e2e/crash.mjs` drives this.

## Gotchas

- Every fault logs console errors (`failExport` and the export bug: see their bullets). Pass them to `openApp` as `expectErrors`, as `e2e/crash.mjs` does: `/^Failed to load resource: net::ERR_FAILED/` and `/Failed to fetch dynamically imported module: .*\/src\/App\.tsx/` for the aborted `App.tsx`, and the thrown message (for example `/Error: x/`) for the render. `close()` fails on any other error, and on an expected one that never appeared.
- Unroute before `Recarregar`, or the page crashes again.
- **Paths you didn't drive:** a path not driven is reported as not verified. A different path to the same feature is no substitute.
