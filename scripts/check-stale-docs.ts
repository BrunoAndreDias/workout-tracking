import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { removedWording, showsWording, staleDocsReport, staleMentions, writtenLines } from './staleDocs.ts'

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
const lines = (text: string) => text.split('\n').filter(Boolean)
const FEATURES = '.claude/skills/verify-treino/features'

let base: string
try {
  base = git('merge-base', 'HEAD', 'origin/main').trim()
} catch {
  console.log('check-stale-docs: no origin/main to compare with, skipped')
  process.exit(0)
}

const removed = removedWording(git('diff', '-U0', '--no-color', '--no-ext-diff', base, '--', 'src'))
if (removed.length === 0) process.exit(0)

const appFiles = lines(git('ls-files', '--cached', '--others', '--exclude-standard', 'src', 'server', 'public', 'index.html')).filter((file) => showsWording(file) && existsSync(file))
const appCode = appFiles.map((file) => readFileSync(file, 'utf8')).join('\n')
const docFiles = [
  ...readdirSync(FEATURES).filter((file) => file.endsWith('.md')).map((file) => `${FEATURES}/${file}`),
  'GLOSSARY.md',
  ...readdirSync('docs').filter((file) => /^glossary-.+\.md$/.test(file)).map((file) => `docs/${file}`),
]
const docs = docFiles.map((file) => ({ file, text: readFileSync(file, 'utf8') }))
const mentions = staleMentions(removed, appCode, docs, writtenLines(git('diff', '-U0', '--no-color', '--no-ext-diff', base, '--', ...docFiles)))
if (mentions.length > 0) {
  console.error(staleDocsReport(mentions))
  process.exit(1)
}
