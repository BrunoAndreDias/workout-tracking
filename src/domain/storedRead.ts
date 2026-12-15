export type StoredRead<T> = { readonly kind: 'read'; readonly value: T } | { readonly kind: 'refused'; readonly rule: string }

export const STORED_RULES = {
  notJson: 'the stored text is JSON',
  notDocument: 'the stored document is an object',
  unknownVersion: 'the stored document has a version this app reads',
  shape: 'the stored document has the stored shape',
} as const

export const readOf = <T>(value: T): StoredRead<T> => ({ kind: 'read', value })

export const refusedBy = (rule: string): StoredRead<never> => ({ kind: 'refused', rule })

export const readIfShaped = <T>(value: T | null): StoredRead<T> => (value === null ? refusedBy(STORED_RULES.shape) : readOf(value))
