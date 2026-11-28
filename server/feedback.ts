import { execFile } from 'node:child_process'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { promisify } from 'node:util'

export type RunCommand = (command: string, args: readonly string[]) => Promise<string>

export type FeedbackDeps = { readonly enabled: boolean; readonly run: RunCommand }

export type FeedbackReply = { readonly status: number; readonly body: { readonly issueUrl: string } | { readonly error: string } }

const MAX_BODY_BYTES = 64 * 1024

export const EXPLORE_LABEL = 'agent:explore'

const execFileAsync = promisify(execFile)

export const runCommand: RunCommand = async (command, args) => (await execFileAsync(command, [...args])).stdout

export const feedbackEnabled = (env: NodeJS.ProcessEnv = process.env): boolean => env.WORKOUT_TEST !== '1'

export function githubRepoFromRemote(remoteUrl: string): string | null {
  const match = /github\.com[:/]([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/.exec(remoteUrl.trim())
  return match ? match[1] : null
}

type Feedback = { readonly title: string; readonly description: string; readonly page: string }

function parseFeedback(input: unknown): Feedback | string {
  if (typeof input !== 'object' || input === null) return 'Escreve um título e uma descrição.'
  const { title, description, page } = input as Record<string, unknown>
  const trimmedTitle = typeof title === 'string' ? title.trim() : ''
  const trimmedDescription = typeof description === 'string' ? description.trim() : ''
  if (!trimmedTitle) return 'Dá um título ao feedback.'
  if (!trimmedDescription) return 'Diz o que aconteceu.'
  return { title: trimmedTitle, description: trimmedDescription, page: typeof page === 'string' && page ? page : '#treino' }
}

const issueBody = ({ description, page }: Feedback) => `_Sent from the feedback button on \`${page}\`._\n\n${description}\n`

function commandOutput(error: unknown): string {
  const stderr = typeof error === 'object' && error !== null && 'stderr' in error ? String(error.stderr).trim() : ''
  const text = stderr || (error instanceof Error ? error.message : String(error))
  return text.length > 300 ? `${text.slice(0, 300)}…` : text
}

function ghHint(output: string): string {
  if (/label/i.test(output) && /not found/i.test(output)) return ` Cria a etiqueta: \`gh label create ${EXPLORE_LABEL}\`.`
  if (/auth|logged in|log ?in|token/i.test(output)) return ' Corre `gh auth status` no Mac.'
  return ''
}

export async function fileFeedback(deps: FeedbackDeps, input: unknown): Promise<FeedbackReply> {
  if (!deps.enabled) return { status: 404, body: { error: 'not found' } }
  const feedback = parseFeedback(input)
  if (typeof feedback === 'string') return { status: 400, body: { error: feedback } }
  let remote: string
  try {
    remote = await deps.run('git', ['remote', 'get-url', 'origin'])
  } catch (e) {
    return { status: 500, body: { error: `O git não encontrou o origin: ${commandOutput(e)}` } }
  }
  const repo = githubRepoFromRemote(remote)
  if (!repo) return { status: 500, body: { error: `O origin não é um repositório do GitHub: ${remote.trim()}` } }
  try {
    const stdout = await deps.run('gh', ['issue', 'create', '--repo', repo, '--title', feedback.title, '--body', issueBody(feedback), '--label', EXPLORE_LABEL])
    return { status: 201, body: { issueUrl: stdout.trim() } }
  } catch (e) {
    const output = commandOutput(e)
    return { status: 502, body: { error: `O gh não criou a issue: ${output}${ghHint(output)}` } }
  }
}

function send(res: ServerResponse, { status, body }: FeedbackReply | { status: number; body: object }) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(body))
}

const TOO_LARGE = Symbol('too large')

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    const onData = (chunk: Buffer) => {
      size += chunk.length
      if (size <= MAX_BODY_BYTES) return void chunks.push(chunk)
      req.off('data', onData).off('end', onEnd).pause()
      resolve(TOO_LARGE)
    }
    const onEnd = () => resolve(parseJson(Buffer.concat(chunks).toString('utf8')))
    req.on('data', onData).once('end', onEnd).once('error', reject)
  })
}

const mediaType = (header: string | undefined): string => (header ?? '').split(';')[0].trim().toLowerCase()

function sameOrigin(req: IncomingMessage): boolean {
  const { origin, host } = req.headers
  if (!origin || !host) return false
  try {
    return new URL(origin).host === host.toLowerCase()
  } catch {
    return false
  }
}

export function feedbackHandler(deps: FeedbackDeps) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (req.method === 'GET') return send(res, { status: 200, body: { enabled: deps.enabled } })
    if (!deps.enabled) return send(res, { status: 404, body: { error: 'not found' } })
    if (req.method !== 'POST') return send(res, { status: 405, body: { error: 'method not allowed' } })
    if (mediaType(req.headers['content-type']) !== 'application/json') return send(res, { status: 415, body: { error: 'O pedido tem de ser JSON.' } })
    if (!sameOrigin(req)) return send(res, { status: 403, body: { error: 'Só a própria app pode enviar feedback.' } })
    try {
      const input = await readJson(req)
      if (input === TOO_LARGE) {
        res.setHeader('connection', 'close')
        res.once('finish', () => req.destroy())
        return send(res, { status: 413, body: { error: 'O feedback é demasiado longo.' } })
      }
      send(res, await fileFeedback(deps, input))
    } catch (e) {
      console.error(e)
      send(res, { status: 500, body: { error: 'O servidor falhou a criar a issue. Vê os logs no Mac.' } })
    }
  }
}

type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void>

const isFeedbackPath = (url: string | undefined): boolean => new URL(url ?? '/', 'http://localhost').pathname === '/api/feedback'

export function withFeedback(api: Handler, deps: FeedbackDeps = { enabled: feedbackEnabled(), run: runCommand }): Handler {
  const feedback = feedbackHandler(deps)
  return (req, res) => (isFeedbackPath(req.url) ? feedback(req, res) : api(req, res))
}
