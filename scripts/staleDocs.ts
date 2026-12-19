type Doc = { file: string; text: string }
type StaleMention = { file: string; line: number; wording: string }

const APP_CODE = /^src\/.+\.tsx?$/
const IS_TEST = [/\.test\.tsx?$/, /\/tests\//]
const STRING = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\$]|\\.|\$(?!\{))*)`/g
const TEMPLATE = /`([^`]*)`/g
const INTERPOLATION = /\$\{[^}]*\}/
const TEMPLATE_HEAD = /`([^`$]{5,})\$\{/g
const MIN_CLAUSE = 12
const CLAUSE_BREAK = /[.:;?!“”"()]/
const CODE_CHARS = /[=;(){}[\]&|]/
const CODE_LINE = /^(case|return|readonly|const|let|export|import|type|interface|function|if|else)\b|^[\w$.?]+:/
const CAPITALISED_WORD = /^\p{Lu}\p{Ll}+$/u
const CLASS_LIST = /^[a-z0-9]+(?:[-_][a-z0-9]+)*(?: [a-z0-9]+(?:[-_][a-z0-9]+)*)*$/

const SHOWN_OUTSIDE_SRC = /^(server\/.+\.ts|index\.html|public\/.+\.(webmanifest|svg|html|json))$/

const isAppCode = (file: string): boolean => APP_CODE.test(file) && !IS_TEST.some((pattern) => pattern.test(file))
export const showsWording = (file: string): boolean => isAppCode(file) || (SHOWN_OUTSIDE_SRC.test(file) && !IS_TEST.some((pattern) => pattern.test(file)))

function looksLikeUiWording(text: string): boolean {
  const letters = text.match(/\p{L}/gu)?.length ?? 0
  if (letters === 0 || text.length < 5 || (text.match(/\d/g)?.length ?? 0) >= letters) return false
  if (!text.includes(' ')) return CAPITALISED_WORD.test(text)
  return !CLASS_LIST.test(text)
}

const tidy = (text: string): string =>
  text
    .replace(/\s+/g, ' ')
    .replace(/^[\s.,:;·”]+/, '')
    .replace(/[\s“(]+$/, '')
    .trim()

function jsxText(code: string): string[] {
  const segments = /[<>{}]/.test(code) ? [...code.matchAll(/(?:^|[>}])([^<>{}]+)(?=[<{]|$)/g)].map((match) => match[1]) : [code]
  return segments.filter((segment) => !CODE_CHARS.test(segment) && !CODE_LINE.test(segment.trim()))
}

function wordingOnLine(line: string): string[] {
  const trimmed = line.trim()
  if (/^(\/\/|\/\*|\*)/.test(trimmed)) return []
  const literals = [...trimmed.matchAll(STRING)].map((match) => match[1] ?? match[2] ?? match[3])
  const withoutLiterals = trimmed.replace(STRING, ' ')
  const templateParts = [...withoutLiterals.matchAll(TEMPLATE)].flatMap((match) => match[1].split(INTERPOLATION))
  const code = withoutLiterals.replace(TEMPLATE, ' ').replace(/\/\/.*$/, '')
  return [...literals, ...templateParts, ...jsxText(code)].map(tidy).filter(looksLikeUiWording)
}

export function removedWording(diff: string): string[] {
  const found = new Set<string>()
  let file = ''
  let inHunk = false
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git')) inHunk = false
    else if (!inHunk && line.startsWith('--- ')) file = line.replace(/^--- (a\/)?/, '')
    else if (line.startsWith('@@')) inHunk = true
    else if (inHunk && line.startsWith('-') && isAppCode(file)) for (const wording of wordingOnLine(line.slice(1))) found.add(wording)
  }
  return [...found]
}

export function writtenLines(diff: string): Map<string, string> {
  const written = new Map<string, string>()
  let file = ''
  let lines: string[] = []
  let removedText: string[] = []
  const flush = () => {
    for (const key of lines) written.set(key, removedText.join('\n'))
    lines = []
    removedText = []
  }
  for (const line of diff.split('\n')) {
    const hunk = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line)
    if (line.startsWith('+++ ')) file = line.replace(/^\+\+\+ (b\/)?/, '')
    else if (line.startsWith('-') && !line.startsWith('--- ')) removedText.push(line.slice(1))
    if (!hunk) continue
    flush()
    const start = Number(hunk[1])
    for (let i = 0; i < Number(hunk[2] ?? 1); i++) lines.push(`${file}:${start + i}`)
  }
  flush()
  return written
}

function stillShownByApp(wording: string, appCode: string, templateHeads: readonly string[]): boolean {
  const longestClause = wording.split(CLAUSE_BREAK).reduce((longest, clause) => (clause.trim().length > longest.length ? clause.trim() : longest), '')
  if (appCode.includes(wording) || templateHeads.some((head) => wording.startsWith(head))) return true
  return longestClause.length >= MIN_CLAUSE && appCode.includes(longestClause)
}

const clausesNaming = (text: string, pattern: RegExp): string[] =>
  text
    .split(/(?<=[,;.])\s+|\n/)
    .map((clause) => clause.trim().replace(/[,;.]$/, ''))
    .filter((clause) => pattern.test(clause))

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function staleMentions(removed: readonly string[], appCode: string, docs: readonly Doc[], linesTheBranchWrote: ReadonlyMap<string, string>): StaleMention[] {
  const templateHeads = [...appCode.matchAll(TEMPLATE_HEAD)].map((match) => match[1].trimStart()).filter((head) => head.length >= 5 && /\p{L}/u.test(head))
  const gone = removed.filter((wording) => !stillShownByApp(wording, appCode, templateHeads))
  const patterns = gone.map((wording) => ({ wording, pattern: new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(wording)}(?![\\p{L}\\p{N}])`, 'u') }))
  const alreadyThere = (key: string, line: string, pattern: RegExp): boolean => {
    const replaced = linesTheBranchWrote.get(key)
    if (replaced === undefined) return true
    const before = new Set(clausesNaming(replaced, pattern))
    return clausesNaming(line, pattern).every((clause) => before.has(clause))
  }
  return docs.flatMap(({ file, text }) =>
    text.split('\n').flatMap((line, i) =>
      patterns.filter(({ pattern }) => pattern.test(line) && alreadyThere(`${file}:${i + 1}`, line, pattern)).map(({ wording }) => ({ file, line: i + 1, wording })),
    ),
  )
}

export function staleDocsReport(mentions: readonly StaleMention[]): string {
  const listed = mentions.map(({ file, line, wording }) => `  ${file}:${line}  "${wording}"`).join('\n')
  return `This branch removes wording from the app that these docs still name:

${listed}

Update or delete each line so it describes the app as it is now.`
}
