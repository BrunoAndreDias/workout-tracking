export function mapSame<T>(items: readonly T[], fn: (item: T, index: number) => T): readonly T[] {
  const mapped = items.map(fn)
  return mapped.every((item, i) => item === items[i]) ? items : mapped
}
