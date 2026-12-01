import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { planRenumbers, relink } from './adr-numbers.ts'

const ADR_DIR = 'docs/adr'

const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8' }).trim()
const lines = (text: string): string[] => text.split('\n').filter(Boolean)

const filesNaming = (text: string): string[] => {
  try {
    return lines(git('grep', '-l', '-F', text))
  } catch (error) {
    if (error instanceof Error && 'status' in error && error.status === 1) return []
    throw error
  }
}

export const renumberClashingAdrs = (): string[] => {
  const onMain = lines(git('ls-tree', '--name-only', 'origin/main', `${ADR_DIR}/`)).map((file) => path.basename(file))
  const added = lines(git('diff', '--name-only', '--diff-filter=A', 'origin/main...HEAD', '--', ADR_DIR)).map((file) => path.basename(file))
  const plan = planRenumbers(onMain, added)
  if (plan.length === 0) return []
  for (const move of plan) {
    git('mv', path.join(ADR_DIR, move.from), path.join(ADR_DIR, move.to))
    for (const file of filesNaming(move.from)) {
      fs.writeFileSync(file, relink(fs.readFileSync(file, 'utf8'), move))
      git('add', file)
    }
  }
  const moved = plan.map(({ from, to }) => `\`${from}\` is now \`${to}\``)
  git('commit', '-m', `Renumber ADRs that main took\n\n${moved.join('\n')}`)
  return moved
}
