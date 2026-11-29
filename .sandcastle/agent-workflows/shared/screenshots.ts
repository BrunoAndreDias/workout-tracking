import * as fs from 'node:fs'
import * as path from 'node:path'

export const EVIDENCE_DIR = '/tmp/evidence'

export const LOCAL_EVIDENCE_DIR = 'e2e/shots/evidence'

export const NO_SCREENSHOTS = '> ⚠️ No screenshots: this change touches `src/ui/` or `src/styles/`, and the implementer saved none. The reviewer takes them.'

const SHOWS_IN_UI = /^src\/(ui|styles)\//

const isPng = (file: string) => file.toLowerCase().endsWith('.png')

export const missingScreenshots = (changedFiles: string[], evidence: string[]): boolean => changedFiles.some((file) => SHOWS_IN_UI.test(file)) && !evidence.some(isPng)

export const withScreenshotWarning = (body: string): string => (body.startsWith(NO_SCREENSHOTS) ? body : `${NO_SCREENSHOTS}\n\n${body}`)

export const evidenceFiles = (dir = EVIDENCE_DIR): string[] => (fs.existsSync(dir) ? fs.readdirSync(dir) : [])

type Pair = { view: string; before?: string; after?: string }

const SIDE = /^(before|after)(?:-(.+))?\.png$/i

export const screenshotPairs = (files: string[]): Pair[] => {
  const pairs = new Map<string, Pair>()
  for (const file of files.filter(isPng)) {
    const match = SIDE.exec(file)
    const side = match?.[1].toLowerCase() === 'before' ? 'before' : 'after'
    const view = match ? (match[2] ?? '') : file.replace(/\.png$/i, '')
    pairs.set(view, { ...pairs.get(view), view, [side]: file })
  }
  return [...pairs.values()].sort((a, b) => a.view.localeCompare(b.view))
}

const image = (dir: string, file: string | undefined) => (file ? `![${file.replace(/\.png$/i, '')}](${path.posix.join(dir, file)})` : '—')

const label = (view: string) => (view ? `**${view}**` : '')

export const screenshotTable = (files: string[], dir = EVIDENCE_DIR): string => {
  const pairs = screenshotPairs(files)
  if (pairs.length === 0) return ''
  if (!pairs.some((pair) => pair.before)) return ['| View | After |', '|---|---|', ...pairs.map(({ view, after }) => `| ${label(view)} | ${image(dir, after)} |`)].join('\n')
  return ['| View | Before | After |', '|---|---|---|', ...pairs.map(({ view, before, after }) => `| ${label(view)} | ${image(dir, before)} | ${image(dir, after)} |`)].join('\n')
}

export const withScreenshotTable = (body: string, table: string): string => {
  if (!table) return body
  const block = `### Screenshots\n\n${table}\n`
  const lines = body.split('\n')
  const evidence = lines.findIndex((line) => line.trimEnd() === '## Evidence')
  if (evidence === -1) return `${body.trimEnd()}\n\n${block}`
  const next = lines.findIndex((line, index) => index > evidence && line.startsWith('## '))
  if (next === -1) return `${body.trimEnd()}\n\n${block}`
  return `${lines.slice(0, next).join('\n').trimEnd()}\n\n${block}\n${lines.slice(next).join('\n')}`
}
