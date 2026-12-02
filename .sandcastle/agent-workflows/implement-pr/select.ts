import * as fs from 'node:fs'
import * as path from 'node:path'
import { outputDir, withFailureReason, writeJson } from '../shared/common.ts'
import { contextMarkdown, feedbackMarkdown } from './feedback-markdown.ts'
import { prCommentsSchema, reviewsSchema, threadsSchema } from './github-data.ts'
import { AGENT_INPUT_DIR, fetchedFile, REFUSAL, SELECTION } from './paths.ts'
import { selectFeedback } from './select-feedback.ts'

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
