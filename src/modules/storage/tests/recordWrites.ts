export function recordWrites(storage: Pick<Storage, 'setItem'>): string[] {
  const writes: string[] = []
  const write = storage.setItem.bind(storage)
  storage.setItem = (key: string, text: string) => {
    writes.push(key)
    write(key, text)
  }
  return writes
}
