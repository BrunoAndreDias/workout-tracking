const SEPARATOR = '\n'

interface TargetReason {
  /** What the app changed or why, as one short line, or null when it only repeats the set fields. */
  readonly change: string | null
  /** What the last session did at this load, such as "Última 30 kg × 6/7/8", or null when there is none. */
  readonly last: string | null
}

/** The text a session saves next to a Suggested Target: the change line, then the last-session line. */
export function saveReason({ change, last }: { readonly change: string; readonly last: string }): string {
  return change + SEPARATOR + last
}

/** Reads a saved reason. A session saved before the quiet line has one text, which shows as the change line. */
export function readReason(saved: string): TargetReason {
  const at = saved.indexOf(SEPARATOR)
  if (at < 0) return { change: saved, last: null }
  return { change: saved.slice(0, at) || null, last: saved.slice(at + SEPARATOR.length) || null }
}
