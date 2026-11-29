import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const MODULES = 'src/modules'
const KNOWN_UNTESTED = []
const isTest = (file) => /\.(test|spec)\.tsx?$/.test(file)

const modules = readdirSync(MODULES, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
const hasTests = (name) => {
  const tests = join(MODULES, name, 'tests')
  return existsSync(tests) && readdirSync(tests).some(isTest)
}

const untested = modules.filter((name) => !hasTests(name) && !KNOWN_UNTESTED.includes(name))
const stale = KNOWN_UNTESTED.filter((name) => !modules.includes(name) || hasTests(name))

if (untested.length > 0) {
  console.error('These modules have no tests:\n')
  for (const name of untested) console.error(`  ${MODULES}/${name}/`)
  console.error(`
Add a tests/ folder with at least one test. Tests import the module only through
its entry points (its root files) and arrange data through the module's own
functions. See ${MODULES}/README.md.`)
}
if (stale.length > 0) {
  console.error(`Remove from KNOWN_UNTESTED in scripts/check-module-tests.mjs (now tested or gone): ${stale.join(', ')}`)
}
if (untested.length > 0 || stale.length > 0) process.exit(1)
