import { readdirSync, readFileSync } from 'node:fs'
import { e2eCopies } from './e2eCopies.ts'

const DRIVER = 'e2e/_driver.mjs'
const files = [
  ...readdirSync('e2e').filter((name) => name.endsWith('.mjs') && !name.startsWith('_')).map((name) => `e2e/${name}`),
  '.claude/skills/verify-treino/scripts/session.mjs',
  'scripts/perf.mjs',
]
const copies = e2eCopies(readFileSync(DRIVER, 'utf8'), Object.fromEntries(files.map((file) => [file, readFileSync(file, 'utf8')])))

if (copies.length > 0) {
  console.error(`These scripts define a name ${DRIVER} exports:\n`)
  for (const { file, name } of copies) console.error(`  ${file}: ${name}`)
  console.error(`\nDelete the copy and import it from ${DRIVER}: a flow, page opener, fault or seed that several scripts share lives there once.`)
  process.exit(1)
}
