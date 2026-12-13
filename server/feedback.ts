import { execFile } from 'node:child_process'
import type { IncomingMessage } from 'node:http'
import { promisify } from 'node:util'
import { fail, succeed } from '../src/domain/outcome.ts'
import type { Outcome } from '../src/domain/outcome.ts'
import { isRecord } from '../src/domain/records.ts'
import { envOf } from './env.ts'
import { endpoint, readBody, send } from './json.ts'
import type { Endpoint } from './json.ts'

export type RunCommand = (command: string, args: readonly string[]) => Promise<string>

export type FeedbackDeps = { readonly enabled: boolean; readonly run: RunCommand }

type FeedbackReply = { readonly status: number; readonly body: { readonly issueUrl: string } | { readonly error: string } }

const MAX_BODY_BYTES = 64 * 1024

const EXPLORE_LABEL = 'agent:explore'

const FEEDBACK_OFF = 'O feedback está desligado neste servidor.'

const execFileAsync = promisify(execFile)

const runCommand: RunCommand = async (command, args) => (await execFileAsync(command, [...args])).stdout

export function feedbackDeps(env: NodeJS.ProcessEnv): FeedbackDeps {
  const read = envOf(env)
  const gh = read.text('WORKOUT_TEST') === '1' ? read.text('WORKOUT_FAKE_GH') ?? null : 'gh'
  if (gh === null) return { enabled: false, run: runCommand }
  return { enabled: true, run: (command, args) => runCommand(command === 'gh' ? gh : command, args) }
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
  if (/label/i.test(output) && /not found/i.test(output)) return ` Cria a etiqueta: \`gh label create ${EXPLORE_LABEL}\`.`
  if (/auth|logged in|log ?in|token/i.test(output)) return ' Corre `gh auth status` no Mac.'
  return ''
}

export async function fileFeedback(deps: FeedbackDeps, input: unknown): Promise<FeedbackReply> {
  if (!deps.enabled) return { status: 404, body: { error: FEEDBACK_OFF } }
  const parsed = parseFeedback(input)
  if (!parsed.ok) return { status: 400, body: { error: parsed.error } }
  const feedback = parsed.value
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
