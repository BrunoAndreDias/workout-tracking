import { z } from 'zod'

export const replySchema = z
  .strictObject({
    replies: z
      .array(
        z.strictObject({
          thread: z.string().min(1).describe('The id of a thread in feedback.md, e.g. PRRT_kwDO..., exactly as it is written there.'),
          body: z.string().trim().min(1).describe('The reply, in Markdown: what you changed and in which commit, or why you changed nothing.'),
        }),
      )
      .describe('One reply per thread in feedback.md, and only those threads.'),
    summary: z
      .string()
      .trim()
      .min(1)
      .describe("A short Markdown comment for the pull request: what you changed for the open threads and the owner's request, and anything you left for the reviewer."),
  })
  .describe('What the workflow posts once your commits are pushed.')

export type ReplyOutput = z.infer<typeof replySchema>
