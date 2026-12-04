export function appendDictation(existing: string, text: string): string {
  const added = text.trim()
  if (added === '') return existing
  if (existing.trim() === '') return added
  return /\n[ \t]*$/.test(existing) ? existing + added : existing.trimEnd() + ' ' + added
}
