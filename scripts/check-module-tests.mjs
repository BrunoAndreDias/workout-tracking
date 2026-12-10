import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const MODULES = 'src/modules'
const KNOWN_UNTESTED = []
const SERVER = 'server'
const KNOWN_UNTESTED_SERVER = ['compress.ts', 'serve.ts', 'userDevPort.ts']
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
functions. Copy ${MODULES}/example/ for the layout.`)
}
if (stale.length > 0) {
  console.error(`Remove from KNOWN_UNTESTED in scripts/check-module-tests.mjs (now tested or gone): ${stale.join(', ')}`)
}

const serverFiles = readdirSync(SERVER).filter((file) => file.endsWith('.ts') && !isTest(file))
const serverHasTest = (file) => existsSync(join(SERVER, file.replace(/\.ts$/, '.test.ts')))
const untestedServer = serverFiles.filter((file) => !serverHasTest(file) && !KNOWN_UNTESTED_SERVER.includes(file))
const staleServer = KNOWN_UNTESTED_SERVER.filter((file) => !serverFiles.includes(file) || serverHasTest(file))

if (untestedServer.length > 0) {
  console.error('These server files have no test beside them:\n')
  for (const file of untestedServer) console.error(`  ${SERVER}/${file}`)
  console.error(`
Add ${SERVER}/<name>.test.ts that drives the file's exports over real HTTP, as
${SERVER}/json.test.ts does.`)
}
if (staleServer.length > 0) {
  console.error(`Remove from KNOWN_UNTESTED_SERVER in scripts/check-module-tests.mjs (now tested or gone): ${staleServer.join(', ')}`)
}
if (untested.length > 0 || stale.length > 0 || untestedServer.length > 0 || staleServer.length > 0) process.exit(1)
