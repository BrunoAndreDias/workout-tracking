import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { hostname, networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { apiHandler } from './api.ts'
import { envOf, serveHost } from './env.ts'
import { feedbackDeps } from './feedback.ts'
import { phoneUrls } from './lanAddresses.ts'
import { servePort } from './port.ts'
import { staticHandler } from './static.ts'
import { dbPath, MAX_BODY_BYTES, openStores } from './storeApi.ts'

const env = envOf(process.env)
const port = servePort(env)
const host = serveHost(env)
const file = dbPath(env)
const stores = openStores(file, () => new Date())
const api = apiHandler(env, { stores: () => stores, maxBodyBytes: MAX_BODY_BYTES, feedback: feedbackDeps(env) })
const server = createServer(staticHandler(fileURLToPath(new URL('../dist/', import.meta.url)), api))

const localHostName = (): string | undefined => {
  try {
    if (process.platform === 'darwin') return `${execFileSync('scutil', ['--get', 'LocalHostName'], { encoding: 'utf8' }).trim()}.local`
    const name = hostname()
    return name.endsWith('.local') ? name : `${name}.local`
  } catch (e) {
    console.log(`No .local name for this Mac: ${e instanceof Error ? e.message : String(e)}`)
    return undefined
  }
}

server.listen(port, host, () => {
  console.log(`Treino on http://${host}:${port}/ (database ${file})`)
  if (host !== '0.0.0.0' && host !== '::') return
  console.log('Open on the iPhone (same Wi-Fi):')
  for (const url of phoneUrls(networkInterfaces(), localHostName(), port)) console.log(`  ${url}`)
  console.log('Prefer the .local address. It survives a new Wi-Fi IP.')
  console.log('Warning: there is no login. Anyone on this Wi-Fi can read and change everything.')
})
