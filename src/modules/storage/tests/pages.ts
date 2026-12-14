import { createStorageSession } from '../session.ts'
import type { StorageSession } from '../session.ts'
import type { BrowserStorage } from '../storageText.ts'
import { createStorageWarning } from '../warning.ts'
import { STORE_ADDRESS } from '../addresses.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'

export const openOn = (storage: BrowserStorage): StorageSession => createStorageSession(storage, createStorageWarning())

export function saveOpened(page: StorageSession) {
  const opened = page.openAll()
  page.saveStores(opened.data, opened.toSave)
  return opened
}

export const storedExercises = (...ids: string[]): Record<string, string> => ({
  [STORE_ADDRESS.exercises]: JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: ids.map((id) => ({ id, name: id })) }),
})
