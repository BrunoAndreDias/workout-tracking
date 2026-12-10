import { execFileSync } from 'node:child_process'
import { missingE2eUpdate } from './e2eTouched.ts'

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const lines = (text: string) => text.split('\n').filter(Boolean)

let base: string
try {
  base = git('merge-base', 'HEAD', 'origin/main')
} catch {
  console.log('check-e2e-touched: no origin/main to compare with, skipped')
  process.exit(0)
}

const changed = [...lines(git('diff', '--name-only', base)), ...lines(git('ls-files', '--others', '--exclude-standard'))]
const problem = missingE2eUpdate(changed, git('log', '--format=%B', `${base}..HEAD`))
if (problem) {
  console.error(problem)
  process.exit(1)
}
