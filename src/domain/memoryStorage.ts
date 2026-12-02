import type { BrowserStorage } from './persistence.ts'

export function memoryStorage(initial: Record<string, string> = {}): BrowserStorage & { data: Record<string, string> } {
  const data: Record<string, string> = { ...initial }
  return {
    data,
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => void (data[k] = v),
    removeItem: (k: string) => void delete data[k],
    key: (i: number) => Object.keys(data)[i] ?? null,
    get length() {
      return Object.keys(data).length
    },
  }
}

export function fullStorage(initial: Record<string, string> = {}) {
  const storage = memoryStorage(initial)
  const write = storage.setItem
  const full = Object.assign(storage, { refuse: (_key: string): boolean => false })
  full.setItem = (key: string, value: string) => {
    if (full.refuse(key)) throw new DOMException('full', 'QuotaExceededError')
    write(key, value)
  }
  return full
}

export function failingReads(initial: Record<string, string> = {}) {
  const storage = memoryStorage(initial)
  const read = storage.getItem
  const failing = Object.assign(storage, { fail: (_key: string): boolean => false })
  failing.getItem = (key: string) => {
    if (failing.fail(key)) throw new DOMException('The operation is insecure.', 'SecurityError')
    return read(key)
  }
  return failing
}
