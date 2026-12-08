import { DONE, fail } from '../domain/outcome.ts'
import type { Outcome } from '../domain/outcome.ts'
import type { FeedbackReply } from './feedbackReplies.ts'
import { parseFeedbackEnabled, parseFeedbackReply } from './feedbackReplies.ts'
import { requestJson } from '../requestJson.ts'
import type { Answer } from '../requestJson.ts'
import { NO_SERVER } from './texts.ts'

const FEEDBACK_PATH = '/api/feedback'

interface Feedback {
  readonly title: string
  readonly description: string
  readonly page: string
}

function filed(answer: Answer<FeedbackReply>): Outcome<void> {
  if (answer.status === 'unreachable') return fail(NO_SERVER)
  if (answer.status === 'timeout') return fail('O servidor não respondeu a tempo. Vê no GitHub se a issue foi criada antes de tentar de novo.')
  if (answer.body === null) return fail(`O servidor respondeu ${answer.status} com uma resposta inválida.`)
  if (answer.kind === 'ok' && answer.body.issueUrl !== null) return DONE
  return fail(answer.body.error ?? `O servidor respondeu ${answer.status}.`)
}

export async function postFeedback(request: typeof fetch, feedback: Feedback, timeoutMs: number): Promise<Outcome<void>> {
  const init = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(feedback) }
  return filed(await requestJson(request, FEEDBACK_PATH, init, parseFeedbackReply, timeoutMs))
}

export async function feedbackEnabled(request: typeof fetch, timeoutMs: number): Promise<boolean> {
  const answer = await requestJson(request, FEEDBACK_PATH, {}, parseFeedbackEnabled, timeoutMs)
  return answer.kind === 'ok' && answer.body
}
