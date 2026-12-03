import { createStorageSession } from '../session.ts'
import type { StorageSession } from '../session.ts'
import type { RemovableStorage } from '../storageText.ts'
import { createStorageHealth } from '../warning.ts'

export const openOn = (storage: RemovableStorage): StorageSession => createStorageSession(storage, createStorageHealth())
