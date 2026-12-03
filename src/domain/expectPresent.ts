export function expectPresent<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error(`Expected a value, got ${String(value)}`)
  return value
}
