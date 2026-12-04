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

type ReadFault = 'always' | 'next' | { nth: number }

export function failingStorage(initial: Record<string, string> = {}) {
  const storage = fullStorage(initial)
  const read = storage.getItem
  const faults = new Map<string, { error: DOMException; reads: number; nth: number | null }>()
  storage.getItem = (key: string) => {
    const fault = faults.get(key)
    if (!fault) return read(key)
    if (fault.nth === null) throw fault.error
    if (++fault.reads < fault.nth) return read(key)
    faults.delete(key)
    throw fault.error
  }
  return Object.assign(storage, {
    failRead(key: string, when: ReadFault): DOMException {
      const error = new DOMException('The operation is insecure.', 'SecurityError')
      const nth = when === 'always' ? null : when === 'next' ? 1 : when.nth
      faults.set(key, { error, reads: 0, nth })
      return error
    },
    readWorks(key: string) {
      faults.delete(key)
    },
  })
}
