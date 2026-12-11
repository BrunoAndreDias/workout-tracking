import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import type { RequestListener } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const OWN_DB = '/tmp/treino-identity-test/workout.sqlite'

const closers: (() => void)[] = []
afterEach(() => closers.splice(0).forEach((close) => close()))

async function serve(listener: RequestListener) {
  const server = createServer(listener)
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  closers.push(() => server.close())
  const address = server.address()
  if (typeof address !== 'object' || address === null) throw new Error('the fake server has no TCP port')
  return `http://127.0.0.1:${address.port}/`
}

const holding = (db: string) =>
  serve((req, res) => {
    if (req.url !== '/api/test-server') {
      res.statusCode = 404
      res.end()
      return
    }
    res.end(JSON.stringify({ db }))
  })

const notATestServer = () =>
  serve((_req, res) => {
    res.statusCode = 404
    res.end()
  })

function run(args: string[], env: Record<string, string>) {
  const cwd = mkdtempSync(join(tmpdir(), 'identity-test-'))
  mkdirSync(join(cwd, 'e2e'))
  closers.push(() => rmSync(cwd, { recursive: true, force: true }))
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, APP_URL: '', WORKOUT_DB: '', E2E_PORT: '', ...env } })
  let stderr = ''
  child.stderr.on('data', (d) => (stderr += d))
  return new Promise<{ status: number | null; stderr: string }>((done, fail) => {
    child.once('error', fail)
    child.once('close', (status) => done({ status, stderr }))
  })
}

const e2eRunner = (env: Record<string, string>) => run([resolve('scripts/e2e.mjs')], env)
const scriptByHand = (env: Record<string, string>) =>
  run(['--input-type=module', '-e', `import { appUrl } from ${JSON.stringify(resolve('e2e/_driver.mjs'))}; console.log(await appUrl())`], env)

describe('e2e.mjs on a running server', () => {
  it('refuses a server that holds another database before it runs a script', async () => {
    const url = await holding('/somewhere/else.sqlite')
    const result = await e2eRunner({ APP_URL: url, WORKOUT_DB: OWN_DB })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(`APP_URL ${url} is not a test server holding WORKOUT_DB ${OWN_DB}`)
  })

  it('refuses a server that is not a test server, such as npm run serve', async () => {
    const url = await notATestServer()
    const result = await e2eRunner({ APP_URL: url, WORKOUT_DB: OWN_DB })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('is not a test server holding WORKOUT_DB')
  })

  it('goes on to the scripts on a test server holding WORKOUT_DB, the show URL included', async () => {
    const url = await holding(OWN_DB)
    const result = await e2eRunner({ APP_URL: `${url}#treino`, WORKOUT_DB: OWN_DB })
    expect(result.stderr).not.toContain('is not a test server')
    expect(result.stderr).toContain('no e2e script matches')
  })
})

describe('an e2e script run by hand', () => {
  it('refuses a server that holds another database', async () => {
    const url = await holding('/somewhere/else.sqlite')
    const result = await scriptByHand({ APP_URL: url, WORKOUT_DB: OWN_DB })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(`APP_URL ${url} is not a test server holding WORKOUT_DB ${OWN_DB}`)
  })

  it('needs WORKOUT_DB to know the server is its own', async () => {
    const url = await holding(OWN_DB)
    const result = await scriptByHand({ APP_URL: url })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('set APP_URL and WORKOUT_DB')
  })

  it('gets the URL of a test server holding WORKOUT_DB', async () => {
    const url = await holding(OWN_DB)
    const result = await scriptByHand({ APP_URL: url, WORKOUT_DB: OWN_DB })
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
  })
})
