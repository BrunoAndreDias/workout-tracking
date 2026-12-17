import { execFile } from 'node:child_process'
import type { IncomingMessage } from 'node:http'
import { promisify } from 'node:util'
import { fail, succeed } from '../src/domain/outcome.ts'
import type { Outcome } from '../src/domain/outcome.ts'
import { isRecord } from '../src/domain/records.ts'
import { endpoint, readBody, send } from './json.ts'
import type { Endpoint } from './json.ts'

export type RunCommand = (command: string, args: readonly string[]) => Promise<string>

export type GithubApi = { readonly token: string; readonly repo: string }

export type FeedbackDeps = { readonly enabled: boolean; readonly run: RunCommand; readonly github?: GithubApi }

type FeedbackReply = { readonly status: number; readonly body: { readonly issueUrl: string } | { readonly error: string } }

const MAX_BODY_BYTES = 64 * 1024

const GITHUB_TIMEOUT_MS = 15_000

const FEEDBACK_OFF = 'O feedback está desligado neste servidor.'

const execFileAsync = promisify(execFile)

const runCommand: RunCommand = async (command, args) => (await execFileAsync(command, [...args])).stdout

type FeedbackSource = {
  readonly test: boolean
  readonly fakeGh: string | undefined
  readonly githubToken: string | undefined
  readonly githubRepo: string | undefined
}

export function feedbackDeps({ test, fakeGh, githubToken, githubRepo }: FeedbackSource): FeedbackDeps {
  const gh = test ? fakeGh ?? null : 'gh'
  if (gh === null) return { enabled: false, run: runCommand }
  const run: RunCommand = (command, args) => runCommand(command === 'gh' ? gh : command, args)
  if (test || !githubToken || !githubRepo) return { enabled: true, run }
  return { enabled: true, run, github: { token: githubToken, repo: githubRepo } }
}

export function githubRepoFromRemote(remoteUrl: string): string | null {
  const match = /github\.com[:/]([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/.exec(remoteUrl.trim())
  return match ? match[1] : null
}

type Feedback = { readonly title: string; readonly description: string; readonly page: string }

function parseFeedback(input: unknown): Outcome<Feedback> {
  if (!isRecord(input)) return fail('Escreve um título e uma descrição.')
  const { title, description, page } = input
  const trimmedTitle = typeof title === 'string' ? title.trim() : ''
  const trimmedDescription = typeof description === 'string' ? description.trim() : ''
  if (!trimmedTitle) return fail('Dá um título ao feedback.')
  if (!trimmedDescription) return fail('Diz o que aconteceu.')
  return succeed({ title: trimmedTitle, description: trimmedDescription, page: typeof page === 'string' && page ? page : '#treino' })
}

const issueBody = ({ description, page }: Feedback) => `_Sent from the feedback button on \`${page}\`._\n\n${description}\n`

function commandOutput(error: unknown): string {
  const stderr = typeof error === 'object' && error !== null && 'stderr' in error ? String(error.stderr).trim() : ''
  const text = stderr || (error instanceof Error ? error.message : String(error))
  return text.length > 300 ? `${text.slice(0, 300)}…` : text
}

function ghHint(output: string): string {
  if (/auth|logged in|log ?in|token/i.test(output)) return ' Corre `gh auth status` no Mac.'
  return ''
}

async function createIssueWithToken({ token, repo }: GithubApi, feedback: Feedback): Promise<FeedbackReply> {
  let response: Response
  try {
    response = await fetch(`https://api.github.com/repos/${repo}/issues`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'treino', 'x-github-api-version': '2022-11-28' },
      body: JSON.stringify({ title: feedback.title, body: issueBody(feedback) }),
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    })
  } catch (e) {
    return { status: 502, body: { error: `O GitHub não respondeu: ${commandOutput(e)}` } }
  }
  const reply: unknown = await response.json().catch(() => null)
  if (response.ok && isRecord(reply) && typeof reply.html_url === 'string') return { status: 201, body: { issueUrl: reply.html_url } }
  const message = isRecord(reply) && typeof reply.message === 'string' ? reply.message : `HTTP ${response.status}`
  const hint = response.status === 401 || response.status === 403 || response.status === 404 ? ' Confirma que o token tem acesso de escrita às issues deste repositório.' : ''
  return { status: 502, body: { error: `O GitHub não criou a issue: ${message}${hint}` } }
}

export async function fileFeedback(deps: FeedbackDeps, input: unknown): Promise<FeedbackReply> {
  if (!deps.enabled) return { status: 404, body: { error: FEEDBACK_OFF } }
  const parsed = parseFeedback(input)
  if (!parsed.ok) return { status: 400, body: { error: parsed.error } }
  const feedback = parsed.value
  if (deps.github) return createIssueWithToken(deps.github, feedback)
  let remote: string
  try {
    remote = await deps.run('git', ['remote', 'get-url', 'origin'])
  } catch (e) {
    return { status: 500, body: { error: `O git não encontrou o origin: ${commandOutput(e)}` } }
  }
  const repo = githubRepoFromRemote(remote)
  if (!repo) return { status: 500, body: { error: `O origin não é um repositório do GitHub: ${remote.trim()}` } }
  try {
    const stdout = await deps.run('gh', ['issue', 'create', '--repo', repo, '--title', feedback.title, '--body', issueBody(feedback)])
    return { status: 201, body: { issueUrl: stdout.trim() } }
  } catch (e) {
    const output = commandOutput(e)
    return { status: 502, body: { error: `O gh não criou a issue: ${output}${ghHint(output)}` } }
  }
}

function parseJson(text: string): Outcome<unknown> {
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch (e) {
    return fail(`O pedido não é JSON válido: ${e instanceof Error ? e.message : String(e)}`)
  }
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

export function feedbackEndpoint(deps: FeedbackDeps): Endpoint {
  return endpoint({ error: 'O servidor falhou a criar a issue. Vê os logs no Mac.' }, async (req, res) => {
    if (req.method === 'GET') return send(res, 200, { enabled: deps.enabled })
    if (!deps.enabled) return send(res, 404, { error: FEEDBACK_OFF })
    if (req.method !== 'POST') return send(res, 405, { error: 'O feedback só aceita GET e POST.' })
    if (mediaType(req.headers['content-type']) !== 'application/json') return send(res, 415, { error: 'O pedido tem de ser JSON.' })
    if (!sameOrigin(req)) return send(res, 403, { error: 'Só a própria app pode enviar feedback.' })
    const text = await readBody(req, MAX_BODY_BYTES)
    if (text === null) return send(res, 413, { error: 'O feedback é demasiado longo.' })
    const json = parseJson(text)
    if (!json.ok) return send(res, 400, { error: json.error })
    const { status, body } = await fileFeedback(deps, json.value)
    send(res, status, body)
  })
}
