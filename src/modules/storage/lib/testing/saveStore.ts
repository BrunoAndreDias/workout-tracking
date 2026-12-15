import type { StorageSession } from '../session.ts'
import { mapStores } from '../stores.ts'
import type { AppData, StoreName } from '../stores.ts'

export function saveStore<N extends StoreName>(page: Pick<StorageSession, 'saveStores'>, name: N, value: AppData[N]): boolean {
  const data: AppData = { ...mapStores((_, def) => def.fresh()), [name]: value }
  return page.saveStores(data, [name]).length === 0
}
