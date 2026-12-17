import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { feedbackDeps, feedbackEndpoint, fileFeedback, githubRepoFromRemote } from './feedback.ts'
import type { RunCommand } from './feedback.ts'
import { asHandler } from './json.ts'
import { listenOnFreePort } from './tests/listen.ts'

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
        args: ['issue', 'create', '--repo', 'alice/treino', '--title', 'O registo perdeu uma série', '--body', '_Sent from the feedback button on `#treino/2026-10-06`._\n\nMarquei a série 3 e desapareceu.\n'],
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

    expect(await fileFeedback({ enabled: false, run }, valid)).toEqual({ status: 404, body: { error: 'O feedback está desligado neste servidor.' } })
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
    ['To get started with GitHub CLI, please run:  gh auth login', 'O gh não criou a issue: To get started with GitHub CLI, please run:  gh auth login Corre `gh auth status` no Mac.'],
    ['HTTP 502: Bad Gateway', 'O gh não criou a issue: HTTP 502: Bad Gateway'],
  ])("answers 502 with gh's error for %j", async (stderr, error) => {
    const { run } = fakeRun('git@github.com:alice/treino.git', failing('Command failed: gh issue create', `${stderr}\n`))

    expect(await fileFeedback({ enabled: true, run }, valid)).toEqual({ status: 502, body: { error } })
  })
})

describe('fileFeedback with a GitHub token', () => {
  afterEach(() => vi.unstubAllGlobals())
  const deps = (run: RunCommand) => ({ enabled: true, run, github: { token: 'tok', repo: 'alice/treino' } })

  it('creates the issue through the API without git, gh or a label', async () => {
    const { run, calls } = fakeRun('unused')
    const seen: { url: string; init: RequestInit | undefined }[] = []
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      seen.push({ url, init })
      return Response.json({ html_url: ISSUE_URL }, { status: 201 })
    })

    expect(await fileFeedback(deps(run), valid)).toEqual({ status: 201, body: { issueUrl: ISSUE_URL } })

    expect(calls).toEqual([])
    expect(seen).toHaveLength(1)
    expect(seen[0].url).toBe('https://api.github.com/repos/alice/treino/issues')
    expect(new Headers(seen[0].init?.headers).get('authorization')).toBe('Bearer tok')
    expect(JSON.parse(String(seen[0].init?.body))).toEqual({ title: valid.title, body: '_Sent from the feedback button on `#treino/2026-10-06`._\n\nMarquei a série 3 e desapareceu.\n' })
  })

  it('answers 502 with the API message and a token hint on a 401', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ message: 'Bad credentials' }, { status: 401 }))

    const reply = await fileFeedback(deps(fakeRun('unused').run), valid)

    expect(reply).toEqual({ status: 502, body: { error: 'O GitHub não criou a issue: Bad credentials Confirma que o token tem acesso de escrita às issues deste repositório.' } })
  })

  it('answers 502 when GitHub cannot be reached', async () => {
    vi.stubGlobal('fetch', async () => { throw new Error('fetch failed') })

    const reply = await fileFeedback(deps(fakeRun('unused').run), valid)

    expect(reply).toEqual({ status: 502, body: { error: 'O GitHub não respondeu: fetch failed' } })
  })

  it('still answers 400 for invalid input without calling the API', async () => {
    const api = vi.fn()
    vi.stubGlobal('fetch', api)

    expect((await fileFeedback(deps(fakeRun('unused').run), { ...valid, title: '' })).status).toBe(400)
    expect(api).not.toHaveBeenCalled()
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
    expect(feedbackDeps({ test: true, fakeGh: undefined, githubToken: undefined, githubRepo: undefined }).enabled).toBe(false)
    expect(feedbackDeps({ test: false, fakeGh: undefined, githubToken: undefined, githubRepo: undefined }).enabled).toBe(true)
  })

  it('uses the API only with a token and repo, and never under WORKOUT_TEST=1', () => {
    const both = { githubToken: 'tok', githubRepo: 'alice/treino' }
    expect(feedbackDeps({ test: false, fakeGh: undefined, ...both }).github).toEqual({ token: 'tok', repo: 'alice/treino' })
    expect(feedbackDeps({ test: false, fakeGh: undefined, githubToken: 'tok', githubRepo: undefined }).github).toBeUndefined()
    expect(feedbackDeps({ test: true, fakeGh: '/x/gh', ...both }).github).toBeUndefined()
  })

  it('runs gh from PATH outside WORKOUT_TEST=1, even with WORKOUT_FAKE_GH set', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'path-gh-'))
    try {
      writeFileSync(join(dir, 'gh'), '#!/bin/sh\necho "path gh"\n', { mode: 0o755 })
      writeFileSync(join(dir, 'fake'), '#!/bin/sh\necho "fake gh"\n', { mode: 0o755 })
      vi.stubEnv('PATH', dir)
      expect(await feedbackDeps({ test: false, fakeGh: join(dir, 'fake'), githubToken: undefined, githubRepo: undefined }).run('gh', [])).toBe('path gh\n')
    } finally {
      vi.unstubAllEnvs()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('is on under WORKOUT_TEST=1 with WORKOUT_FAKE_GH, and runs that script instead of gh', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'fake-gh-'))
    try {
      const fakeGh = join(dir, 'gh')
      writeFileSync(fakeGh, '#!/bin/sh\necho "fake $1"\n', { mode: 0o755 })
      const deps = feedbackDeps({ test: true, fakeGh, githubToken: undefined, githubRepo: undefined })
      expect(deps.enabled).toBe(true)
      expect(await deps.run('gh', ['issue'])).toBe('fake issue\n')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('feedbackEndpoint', () => {
  let close = () => {}
  afterEach(() => close())

  async function listen(enabled: boolean, run: RunCommand) {
    const server = createServer(asHandler(feedbackEndpoint({ enabled, run })))
    const url = await listenOnFreePort(server)
    close = () => server.close()
    return url.origin
  }

  const post = (url: string, body: string, headers: Record<string, string> = {}) =>
    fetch(`${url}/api/feedback`, { method: 'POST', headers: { 'content-type': 'application/json', origin: url, ...headers }, body })

  it('files a posted issue', async () => {
    const { run } = fakeRun('git@github.com:alice/treino.git')
    const url = await listen(true, run)

    expect(await (await fetch(`${url}/api/feedback`)).json()).toEqual({ enabled: true })
    const filed = await post(url, JSON.stringify(valid))
    expect(filed.status).toBe(201)
    expect(await filed.json()).toEqual({ issueUrl: ISSUE_URL })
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

    const reply = await post(url, '{')

    expect(reply.status).toBe(400)
    expect(await reply.json()).toEqual({ error: expect.stringMatching(/^O pedido não é JSON válido: /) })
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

  it('reads a body past 64 KiB to its end and answers 413 with a reason the app can show', async () => {
    const { run, calls } = fakeRun('git@github.com:alice/treino.git')
    const url = await listen(true, run)

    const reply = await post(url, JSON.stringify({ ...valid, description: 'x'.repeat(4 * 1024 * 1024) }))

    expect(reply.status).toBe(413)
    expect(await reply.json()).toEqual({ error: 'O feedback é demasiado longo.' })
    expect(reply.headers.get('connection')).not.toBe('close')
    expect(calls).toEqual([])
  })
})
