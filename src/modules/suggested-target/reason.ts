const SEPARATOR = '\n'

interface TargetReason {
  readonly change: string | null
  readonly last: string | null
}

export function saveReason({ change, last }: { readonly change: string; readonly last: string }): string {
  return change + SEPARATOR + last
}

export function readReason(saved: string): TargetReason {
  const at = saved.indexOf(SEPARATOR)
  if (at < 0) return { change: saved, last: null }
  return { change: saved.slice(0, at) || null, last: saved.slice(at + SEPARATOR.length) || null }
}
