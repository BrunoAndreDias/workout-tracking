import { describe, expect, it } from 'vitest'
import { answering, down, hang } from '../requestFixtures.ts'
import { feedbackEnabled, postFeedback } from './feedbackRequests.ts'

const FEEDBACK = { title: 'Teste', description: 'Só um teste.', page: '#treino' }

describe('postFeedback', () => {
  it('posts the feedback as JSON and gives no error once a 2xx carries an issue URL', async () => {
    const sent: { url: string; init?: RequestInit }[] = []
    const request = (url: string | URL | Request, init?: RequestInit) => {
      sent.push({ url: String(url), init })
      return Promise.resolve(Response.json({ issueUrl: 'https://example.test/issues/1' }, { status: 201 }))
    }
    expect(await postFeedback(request, FEEDBACK, 1000)).toEqual({ ok: true, value: undefined })
    expect(sent).toHaveLength(1)
    expect(sent[0].url).toBe('/api/feedback')
    expect(sent[0].init?.method).toBe('POST')
    expect(new Headers(sent[0].init?.headers).get('content-type')).toBe('application/json')
    expect(JSON.parse(String(sent[0].init?.body))).toEqual(FEEDBACK)
  })

  it('shows the error the server gives, even beside an issue URL on a failed reply', async () => {
    expect(await postFeedback(answering(Response.json({ error: 'Diz o que aconteceu.' }, { status: 400 })), FEEDBACK, 1000)).toEqual({ ok: false, error: 'Diz o que aconteceu.' })
    expect(await postFeedback(answering(Response.json({ error: 'O gh não criou a issue: offline' }, { status: 502 })), FEEDBACK, 1000)).toEqual({ ok: false, error: 'O gh não criou a issue: offline' })
    expect(await postFeedback(answering(Response.json({ issueUrl: 'https://example.test/issues/1', error: 'X' }, { status: 500 })), FEEDBACK, 1000)).toEqual({ ok: false, error: 'X' })
  })

  it('shows the error of a 2xx without an issue URL', async () => {
    expect(await postFeedback(answering(Response.json({ error: 'estranho' }, { status: 200 })), FEEDBACK, 1000)).toEqual({ ok: false, error: 'estranho' })
  })

  it('names the status of a reply it cannot read', async () => {
    expect(await postFeedback(answering(new Response('<html>Bad Gateway</html>', { status: 502 })), FEEDBACK, 1000)).toEqual({ ok: false, error: 'O servidor respondeu 502 com uma resposta inválida.' })
    expect(await postFeedback(answering(Response.json({ issueUrl: '' }, { status: 201 })), FEEDBACK, 1000)).toEqual({ ok: false, error: 'O servidor respondeu 201 com uma resposta inválida.' })
  })

  it('says there is no connection when the request never reached the server', async () => {
    expect(await postFeedback(down, FEEDBACK, 1000)).toEqual({ ok: false, error: 'Sem ligação ao servidor.' })
  })

  it('gives up on a server that never answers and says to look on GitHub', async () => {
    expect(await postFeedback(hang, FEEDBACK, 20)).toEqual({ ok: false, error: 'O servidor não respondeu a tempo. Vê no GitHub se a issue foi criada antes de tentar de novo.' })
  })
})

describe('feedbackEnabled', () => {
  it('is on only when the server says so', async () => {
    expect(await feedbackEnabled(answering(Response.json({ enabled: true })), 1000)).toBe(true)
    expect(await feedbackEnabled(answering(Response.json({ enabled: false })), 1000)).toBe(false)
  })

  it('is off when the server does not answer, refuses or answers something else', async () => {
    expect(await feedbackEnabled(down, 1000)).toBe(false)
    expect(await feedbackEnabled(hang, 20)).toBe(false)
    expect(await feedbackEnabled(answering(Response.json({ enabled: true }, { status: 404 })), 1000)).toBe(false)
    expect(await feedbackEnabled(answering(Response.json({ enabled: 'yes' })), 1000)).toBe(false)
  })
})
