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

export async function fileFeedback(deps: FeedbackDeps, input: unknown): Promise<FeedbackReply> {
  if (!deps.enabled) return { status: 404, body: { error: 'not found' } }
  const feedback = parseFeedback(input)
  if (typeof feedback === 'string') return { status: 400, body: { error: feedback } }
  const remote = await deps.run('git', ['remote', 'get-url', 'origin'])
  const repo = githubRepoFromRemote(remote)
  if (!repo) return { status: 500, body: { error: `O origin não é um repositório do GitHub: ${remote.trim()}` } }
  const stdout = await deps.run('gh', ['issue', 'create', '--repo', repo, '--title', feedback.title, '--body', issueBody(feedback), '--label', EXPLORE_LABEL])
  return { status: 201, body: { issueUrl: stdout.trim() } }
}

function send(res: ServerResponse, { status, body }: FeedbackReply | { status: number; body: object }) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(body))
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size <= MAX_BODY_BYTES) chunks.push(chunk)
  }
  if (size > MAX_BODY_BYTES) return null
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return null
  }
}

export function feedbackHandler(deps: FeedbackDeps) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (req.method === 'GET') return send(res, { status: 200, body: { enabled: deps.enabled } })
    if (!deps.enabled) return send(res, { status: 404, body: { error: 'not found' } })
    if (req.method !== 'POST') return send(res, { status: 405, body: { error: 'method not allowed' } })
    try {
      send(res, await fileFeedback(deps, await readJson(req)))
    } catch (e) {
      console.error(e)
      send(res, { status: 502, body: { error: 'O gh não conseguiu criar a issue. Corre `gh auth status` no Mac.' } })
    }
  }
}

type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void>

const isFeedbackPath = (url: string | undefined): boolean => new URL(url ?? '/', 'http://localhost').pathname === '/api/feedback'

export function withFeedback(api: Handler, deps: FeedbackDeps = { enabled: feedbackEnabled(), run: runCommand }): Handler {
  const feedback = feedbackHandler(deps)
  return (req, res) => (isFeedbackPath(req.url) ? feedback(req, res) : api(req, res))
}
