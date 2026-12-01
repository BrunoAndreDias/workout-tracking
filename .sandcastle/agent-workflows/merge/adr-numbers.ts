export type Renumber = { readonly from: string; readonly to: string }

const ADR_FILE = /^(\d{4})-.+\.md$/

const numberOf = (file: string): number | null => {
  const match = ADR_FILE.exec(file)
  return match ? Number(match[1]) : null
}

export const planRenumbers = (onMain: readonly string[], addedOnBranch: readonly string[]): Renumber[] => {
  const taken = new Set(onMain.map(numberOf).filter((n) => n !== null))
  let next = Math.max(0, ...taken, ...addedOnBranch.map(numberOf).filter((n) => n !== null)) + 1
  const plan: Renumber[] = []
  for (const file of [...addedOnBranch].sort()) {
    const n = numberOf(file)
    if (n === null) continue
    if (!taken.has(n)) {
      taken.add(n)
      continue
    }
    const to = `${String(next).padStart(4, '0')}${file.slice(4)}`
    taken.add(next)
    next += 1
    plan.push({ from: file, to })
  }
  return plan
}

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const relink = (text: string, { from, to }: Renumber): string =>
  text
    .replace(new RegExp(`ADR-${from.slice(0, 4)}\\]\\(([^)]*?)${escape(from)}\\)`, 'g'), `ADR-${to.slice(0, 4)}]($1${to})`)
    .replaceAll(from, to)
