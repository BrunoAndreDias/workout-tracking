export type Outcome<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string }

export const succeed = <T>(value: T): Outcome<T> => ({ ok: true, value })

export const fail = (error: string): { readonly ok: false; readonly error: string } => ({ ok: false, error })

export const DONE: Outcome<void> = { ok: true, value: undefined }
