import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { feedbackEnabled, fileFeedback, githubRepoFromRemote, withFeedback } from './feedback.ts'
import type { RunCommand } from './feedback.ts'

const ISSUE_URL = 'https://github.com/alice/treino/issues/7'

function fakeRun(origin: string, gh: () => string = () => `${ISSUE_URL}\n`) {
  const calls: { command: string; args: readonly string[] }[] = []
  const run: RunCommand = async (command, args) => {
    calls.push({ command, args })
    return command === 'git' ? `${origin}\n` : gh()
  }
  return { run, calls }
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
})

describe('githubRepoFromRemote', () => {
  it.each(['https://github.com/alice/treino.git', 'https://github.com/alice/treino', 'ssh://git@github.com/alice/treino.git', 'git@github.com:alice/treino.git'])(
    'reads alice/treino from %s',
    (remote) => expect(githubRepoFromRemote(remote)).toBe('alice/treino'),
  )
})

describe('feedbackEnabled', () => {
  it('is off under WORKOUT_TEST=1 and on otherwise', () => {
    expect(feedbackEnabled({ WORKOUT_TEST: '1' })).toBe(false)
    expect(feedbackEnabled({})).toBe(true)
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

  const post = (url: string, body: string) => fetch(`${url}/api/feedback`, { method: 'POST', headers: { 'content-type': 'application/json' }, body })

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
    const { run } = fakeRun('git@github.com:alice/treino.git', () => {
      throw new Error('gh: not logged in')
    })
    const url = await listen(true, run)
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})

    const reply = await post(url, JSON.stringify(valid))

    expect(reply.status).toBe(502)
    expect(logged).toHaveBeenCalled()
    logged.mockRestore()
  })
})
