import { readdirSync, readFileSync } from 'node:fs'

const ADR_DIR = 'docs/adr'
const GLOSSARIES = [
  'GLOSSARY.md',
  ...readdirSync('docs')
    .filter((file) => /^glossary-.+\.md$/.test(file))
    .map((file) => `docs/${file}`),
]
const MAX_GLOSSARY_LINE = 400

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

if (problems.length > 0) {
  for (const problem of problems) console.error(problem)
  process.exit(1)
}
