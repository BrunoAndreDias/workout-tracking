import { createStorageSession } from '../session.ts'
import type { StorageSession } from '../session.ts'
import type { BrowserStorage } from '../storageText.ts'
import { createStorageWarning } from '../warning.ts'

export const openOn = (storage: BrowserStorage): StorageSession => createStorageSession(storage, createStorageWarning())
