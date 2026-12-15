import { readdirSync, readFileSync } from 'node:fs'
import { lightBackgroundProblems, TOKENS_CSS } from './lightBackground.ts'

const ADR_DIR = 'docs/adr'
const GLOSSARIES = [
  'GLOSSARY.md',
  ...readdirSync('docs')
    .filter((file) => /^glossary-.+\.md$/.test(file))
    .map((file) => `docs/${file}`),
]
const MAX_GLOSSARY_LINE = 400
const RESEARCH_DIR = 'docs/research'
const RESEARCH_DATE_LINES = 5
const RESEARCHED = /^Researched \d{4}-\d{2}-\d{2}\b/

const problems = []

const byNumber = new Map()
for (const file of readdirSync(ADR_DIR)) {
  const number = /^(\d{4})-/.exec(file)?.[1]
  if (number) byNumber.set(number, [...(byNumber.get(number) ?? []), file])
}
for (const [number, files] of byNumber) {
  if (files.length > 1) {
    problems.push(`ADR-${number} is taken by ${files.length} files: ${files.join(', ')}.
  Give the newer one the next free number and update every link to it.`)
  }
}

for (const glossary of GLOSSARIES) {
  readFileSync(glossary, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      if (line.length > MAX_GLOSSARY_LINE) {
        problems.push(`${glossary}:${i + 1} is ${line.length} characters, over ${MAX_GLOSSARY_LINE}.
  Put each sentence on its own line, so two branches editing different sentences merge without a conflict.`)
      }
    })
}

for (const file of readdirSync(RESEARCH_DIR).filter((name) => name.endsWith('.md'))) {
  const head = readFileSync(`${RESEARCH_DIR}/${file}`, 'utf8').split('\n').slice(0, RESEARCH_DATE_LINES)
  if (!head.some((line) => RESEARCHED.test(line))) {
    problems.push(`${RESEARCH_DIR}/${file} has no research date.
  Put "Researched YYYY-MM-DD." in its first ${RESEARCH_DATE_LINES} lines, the day the sources were read, so a reader can tell how old it is.`)
  }
}

problems.push(
  ...lightBackgroundProblems({
    tokensCss: readFileSync(TOKENS_CSS, 'utf8'),
    manifest: readFileSync('public/manifest.webmanifest', 'utf8'),
    indexHtml: readFileSync('index.html', 'utf8'),
    icons: Object.fromEntries(
      readdirSync('public')
        .filter((file) => file.endsWith('.png'))
        .map((file) => [`public/${file}`, readFileSync(`public/${file}`)]),
    ),
  }),
)

if (problems.length > 0) {
  for (const problem of problems) console.error(problem)
  process.exit(1)
}
