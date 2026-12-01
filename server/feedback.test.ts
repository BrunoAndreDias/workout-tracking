import { createServer, request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { feedbackDeps, fileFeedback, githubRepoFromRemote, withFeedback } from './feedback.ts'
import type { RunCommand } from './feedback.ts'

const ISSUE_URL = 'https://github.com/alice/treino/issues/7'

function fakeRun(origin: string | (() => string), gh: () => string = () => `${ISSUE_URL}\n`) {
  const calls: { command: string; args: readonly string[] }[] = []
  const run: RunCommand = async (command, args) => {
    calls.push({ command, args })
    if (command === 'gh') return gh()
    return typeof origin === 'string' ? `${origin}\n` : origin()
  }
  return { run, calls }
}

const failing = (message: string, stderr: string) => () => {
  throw Object.assign(new Error(message), { stderr })
}

const valid = { title: 'O registo perdeu uma série', description: 'Marquei a série 3 e desapareceu.', page: '#treino/2026-10-06' }

describe('fileFeedback', () => {
  it("files the feedback on origin's repo and returns the issue URL", async () => {
    const { run, calls } = fakeRun('git@github.com:alice/treino.git')

    const reply = await fileFeedback({ enabled: true, run }, valid)

    expect(reply).toEqual({ status: 201, body: { issueUrl: ISSUE_URL } })
    expect(calls).toEqual([
      { command: 'git', args: ['remote', 'get-url', 'origin'] },
      {
        command: 'gh',
        args: ['issue', 'create', '--repo', 'alice/treino', '--title', 'O registo perdeu uma série', '--body', '_Sent from the feedback button on `#treino/2026-10-06`._\n\nMarquei a série 3 e desapareceu.\n', '--label', 'agent:explore'],
      },
    ])
  })

  it('trims the title and description', async () => {
    const { run, calls } = fakeRun('git@github.com:alice/treino.git')

    await fileFeedback({ enabled: true, run }, { title: '  Título  ', description: ' Texto \n' })

    expect(calls[1].args.slice(4, 8)).toEqual(['--title', 'Título', '--body', '_Sent from the feedback button on `#treino`._\n\nTexto\n'])
  })

  it('answers 404 and runs nothing when disabled', async () => {
    const { run, calls } = fakeRun('git@github.com:alice/treino.git')

    expect(await fileFeedback({ enabled: false, run }, valid)).toEqual({ status: 404, body: { error: 'not found' } })
    expect(calls).toEqual([])
  })

  it.each([
    [{ ...valid, title: '   ' }, 'Dá um título ao feedback.'],
    [{ ...valid, description: '' }, 'Diz o que aconteceu.'],
    [{ title: 3, description: 'x' }, 'Dá um título ao feedback.'],
    [null, 'Escreve um título e uma descrição.'],
  ])('answers 400 and runs nothing for %j', async (input, error) => {
    const { run, calls } = fakeRun('git@github.com:alice/treino.git')

    expect(await fileFeedback({ enabled: true, run }, input)).toEqual({ status: 400, body: { error } })
    expect(calls).toEqual([])
  })

  it('answers 500 and never calls gh when origin is not on GitHub', async () => {
    const { run, calls } = fakeRun('https://gitlab.com/alice/treino.git')

    const reply = await fileFeedback({ enabled: true, run }, valid)

    expect(reply.status).toBe(500)
    expect(calls.map((call) => call.command)).toEqual(['git'])
  })

  it("answers 500 with git's error and never calls gh when origin is missing", async () => {
    const { run, calls } = fakeRun(failing('Command failed: git remote get-url origin', "error: No such remote 'origin'\n"))

    const reply = await fileFeedback({ enabled: true, run }, valid)

    expect(reply).toEqual({ status: 500, body: { error: "O git não encontrou o origin: error: No such remote 'origin'" } })
    expect(calls.map((call) => call.command)).toEqual(['git'])
  })

  it.each([
    ["could not add label: 'agent:explore' not found", "O gh não criou a issue: could not add label: 'agent:explore' not found Cria a etiqueta: `gh label create agent:explore`."],
    ['To get started with GitHub CLI, please run:  gh auth login', 'O gh não criou a issue: To get started with GitHub CLI, please run:  gh auth login Corre `gh auth status` no Mac.'],
    ['HTTP 502: Bad Gateway', 'O gh não criou a issue: HTTP 502: Bad Gateway'],
  ])("answers 502 with gh's error for %j", async (stderr, error) => {
    const { run } = fakeRun('git@github.com:alice/treino.git', failing('Command failed: gh issue create', `${stderr}\n`))

    expect(await fileFeedback({ enabled: true, run }, valid)).toEqual({ status: 502, body: { error } })
  })
})

describe('githubRepoFromRemote', () => {
  it.each(['https://github.com/alice/treino.git', 'https://github.com/alice/treino', 'ssh://git@github.com/alice/treino.git', 'git@github.com:alice/treino.git'])(
    'reads alice/treino from %s',
    (remote) => expect(githubRepoFromRemote(remote)).toBe('alice/treino'),
  )
})

describe('feedbackDeps', () => {
  it('is off under WORKOUT_TEST=1 and on otherwise', () => {
    expect(feedbackDeps({ WORKOUT_TEST: '1' }).enabled).toBe(false)
    expect(feedbackDeps({}).enabled).toBe(true)
  })
})

describe('withFeedback', () => {
  let close = () => {}
  afterEach(() => close())

  async function listen(enabled: boolean, run: RunCommand) {
    const server = createServer(withFeedback(async (_req, res) => void res.writeHead(299).end(), { enabled, run }))
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    close = () => server.close()
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  }

  const post = (url: string, body: string, headers: Record<string, string> = {}) =>
    fetch(`${url}/api/feedback`, { method: 'POST', headers: { 'content-type': 'application/json', origin: url, ...headers }, body })

  it('files a posted issue and leaves every other path to the store API', async () => {
    const { run } = fakeRun('git@github.com:alice/treino.git')
    const url = await listen(true, run)

    expect(await (await fetch(`${url}/api/feedback`)).json()).toEqual({ enabled: true })
    const filed = await post(url, JSON.stringify(valid))
    expect(filed.status).toBe(201)
    expect(await filed.json()).toEqual({ issueUrl: ISSUE_URL })
    expect((await fetch(`${url}/api/stores`)).status).toBe(299)
  })

  it('says it is off and answers 404 to a POST when disabled', async () => {
    const { run, calls } = fakeRun('git@github.com:alice/treino.git')
    const url = await listen(false, run)

    expect(await (await fetch(`${url}/api/feedback`)).json()).toEqual({ enabled: false })
    expect((await post(url, JSON.stringify(valid))).status).toBe(404)
    expect(calls).toEqual([])
  })

  it('answers 400 to a body that is not JSON', async () => {
    const { run } = fakeRun('git@github.com:alice/treino.git')
    const url = await listen(true, run)

    expect((await post(url, '{')).status).toBe(400)
  })

  it('answers 502 when gh fails', async () => {
    const { run } = fakeRun('git@github.com:alice/treino.git', failing('gh: not logged in', ''))
    const url = await listen(true, run)

    const reply = await post(url, JSON.stringify(valid))

    expect(reply.status).toBe(502)
    expect(await reply.json()).toEqual({ error: 'O gh não criou a issue: gh: not logged in Corre `gh auth status` no Mac.' })
  })

  it.each([
    ['a text/plain body', { 'content-type': 'text/plain' }, 415],
    ['a form body', { 'content-type': 'application/x-www-form-urlencoded' }, 415],
    ['no Origin', { origin: '' }, 403],
    ['another site as Origin', { origin: 'https://evil.example' }, 403],
    ['an opaque Origin', { origin: 'null' }, 403],
  ])('refuses %s and runs nothing', async (_, headers, status) => {
    const { run, calls } = fakeRun('git@github.com:alice/treino.git')
    const url = await listen(true, run)

    expect((await post(url, JSON.stringify(valid), headers)).status).toBe(status)
    expect(calls).toEqual([])
  })

  it('takes JSON with a charset from its own origin', async () => {
    const { run } = fakeRun('git@github.com:alice/treino.git')
    const url = await listen(true, run)

    expect((await post(url, JSON.stringify(valid), { 'content-type': 'application/json; charset=utf-8' })).status).toBe(201)
  })

  it('stops reading a streamed body past 64 KiB, answers 413 and closes the connection', async () => {
    const { run, calls } = fakeRun('git@github.com:alice/treino.git')
    const url = new URL(await listen(true, run))
    const chunk = 'x'.repeat(16 * 1024)

    const reply = await new Promise<{ status: number; closed: Promise<void> }>((resolve, reject) => {
      const req = request({ host: url.hostname, port: url.port, path: '/api/feedback', method: 'POST', headers: { 'content-type': 'application/json', origin: url.origin } })
      const closed = new Promise<void>((done) => req.once('close', done))
      req.once('response', (res) => {
        res.resume()
        resolve({ status: res.statusCode ?? 0, closed })
      })
      req.once('error', reject)
      const write = () => {
        if (req.destroyed) return
        req.write(chunk)
        setTimeout(write, 5)
      }
      write()
    })

    expect(reply.status).toBe(413)
    await reply.closed
    expect(calls).toEqual([])
  })
})
