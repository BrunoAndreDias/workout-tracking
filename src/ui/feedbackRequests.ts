import type { FeedbackReply } from '../domain/storeProtocol.ts'
import { parseFeedbackEnabled, parseFeedbackReply } from '../domain/storeProtocol.ts'
import { requestJson } from '../requestJson.ts'
import type { Answer } from '../requestJson.ts'

const FEEDBACK_PATH = '/api/feedback'

export interface Feedback {
  readonly title: string
  readonly description: string
  readonly page: string
}

function filingError(answer: Answer<FeedbackReply>): string | null {
  if (answer.status === 'unreachable') return 'Sem ligação ao servidor.'
  if (answer.status === 'timeout') return 'O servidor não respondeu a tempo. Vê no GitHub se a issue foi criada antes de tentar de novo.'
  if (answer.body === null) return `O servidor respondeu ${answer.status} com uma resposta inválida.`
  if (answer.kind === 'ok' && answer.body.issueUrl !== null) return null
  return answer.body.error ?? `O servidor respondeu ${answer.status}.`
}

export async function postFeedback(request: typeof fetch, feedback: Feedback, timeoutMs: number): Promise<string | null> {
  const init = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(feedback) }
  return filingError(await requestJson(request, FEEDBACK_PATH, init, parseFeedbackReply, timeoutMs))
}

export async function feedbackEnabled(request: typeof fetch, timeoutMs: number): Promise<boolean> {
  const answer = await requestJson(request, FEEDBACK_PATH, {}, parseFeedbackEnabled, timeoutMs)
  return answer.kind === 'ok' && answer.body
}
