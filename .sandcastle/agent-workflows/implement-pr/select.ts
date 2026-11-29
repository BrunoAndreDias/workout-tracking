import * as fs from 'node:fs'
import * as path from 'node:path'
import { z } from 'zod'
import { outputDir, withFailureReason, writeJson } from '../shared/common.ts'
import { contextMarkdown, feedbackMarkdown } from './feedback-markdown.ts'
import { prCommentsSchema, reviewsSchema, threadsSchema } from './github-data.ts'
import { AGENT_INPUT_DIR, fetchedFile, REFUSAL, SELECTION } from './paths.ts'
import { selectFeedback } from './select-feedback.ts'
import type { OpenComments } from './select-feedback.ts'

const threadFields = {
  id: z.string(),
  path: z.string(),
  line: z.number().nullable(),
  outdated: z.boolean(),
  comments: z.array(z.object({ author: z.string(), body: z.string(), createdAt: z.string(), toActOn: z.boolean() })),
}

export const openCommentsSchema: z.ZodType<OpenComments> = z.object({
  act: z.literal(true),
  request: z.object({ author: z.string(), body: z.string(), at: z.string(), url: z.string().nullable() }).nullable(),
  threads: z.array(z.object({ ...threadFields, replyTo: z.number() })),
  context: z.object({
    entries: z.array(z.object({ author: z.string(), body: z.string(), at: z.string(), kind: z.string() })),
    threads: z.array(z.object({ ...threadFields, status: z.enum(['resolved', 'answered']) })),
  }),
})

const read = (name: 'reviews' | 'threads' | 'comments'): unknown => JSON.parse(fs.readFileSync(fetchedFile(name), 'utf8'))

if (import.meta.main) {
  const selection = await withFailureReason('Reading the pull request reviews failed', async () =>
    selectFeedback({
      reviews: reviewsSchema.parse(read('reviews')),
      threads: threadsSchema.parse(read('threads')),
      comments: prCommentsSchema.parse(read('comments')),
      requestId: process.env.REQUEST_COMMENT_ID || undefined,
    }),
  )

  if (!selection.act) {
    fs.writeFileSync(path.join(outputDir(), REFUSAL), `Refused to address the comments: ${selection.refusal}\n`)
    console.log(selection.refusal)
  } else {
    writeJson(SELECTION, selection)
    fs.mkdirSync(AGENT_INPUT_DIR, { recursive: true })
    fs.writeFileSync(path.join(AGENT_INPUT_DIR, 'feedback.md'), feedbackMarkdown(selection))
    fs.writeFileSync(path.join(AGENT_INPUT_DIR, 'context.md'), contextMarkdown(selection))
    console.log(`Acting on ${selection.threads.length} open thread(s)${selection.request ? ', asked in a comment' : ', asked by label'}.`)
  }
}
