import type { ReplyOutput } from './reply-schema.ts'
import type { SelectedThread } from './select-feedback.ts'

export const UNANSWERED = 'This run gave no answer for this thread. Its summary comment on the pull request may say more.'

export type PlannedReply = { readonly thread: string; readonly replyTo: number; readonly body: string; readonly answered: boolean }

export function planReplies(threads: readonly SelectedThread[], output: ReplyOutput): { replies: PlannedReply[]; unknown: string[] } {
  const known = new Set(threads.map((thread) => thread.id))
  const unknown = output.replies.filter((reply) => !known.has(reply.thread)).map((reply) => reply.thread)
  const replies = threads.map((thread) => {
    const answer = output.replies.find((reply) => reply.thread === thread.id)
    return { thread: thread.id, replyTo: thread.replyTo, body: answer?.body ?? UNANSWERED, answered: answer !== undefined }
  })
  return { replies, unknown }
}
