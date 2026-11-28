import * as fs from 'node:fs'
import * as path from 'node:path'
import * as sandcastle from '@ai-hero/sandcastle'
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox'
import { claudeAgent, fail, outputDir, required, withFailureReason, writeJson } from '../shared/common.ts'
import { extractionPrompt } from '../shared/extraction-prompt.ts'
import { runWithExtraction } from '../shared/run-with-extraction.ts'
import { IMPLEMENT_PR_PROMPT, implementPrArgs, REPLIES, SELECTION, SUMMARY } from './paths.ts'
import { planReplies } from './plan-replies.ts'
import { replySchema } from './reply-schema.ts'
import type { RequestedChanges } from './select-feedback.ts'

const promptArgs = implementPrArgs({ prNumber: required('PR_NUMBER'), branch: required('BRANCH') })
const selection = await withFailureReason('Reading the selected review failed', async () => JSON.parse(fs.readFileSync(path.join(outputDir(), SELECTION), 'utf8')) as RequestedChanges)

const result = await withFailureReason('The Implement PR agent stopped', () =>
  runWithExtraction({
    name: 'implement-pr',
    agent: claudeAgent(),
    sandbox: noSandbox(),
    logging: { type: 'stdout' },
    promptFile: IMPLEMENT_PR_PROMPT,
    promptArgs,
    output: sandcastle.Output.object({ tag: 'replies', schema: replySchema }),
    extractionPrompt: extractionPrompt('replies', replySchema),
  }),
)

const { replies, unknown } = planReplies(selection.threads, result.output)
for (const thread of unknown) console.error(`Dropping the reply to ${thread}: it is not a thread of the review this run acts on.`)

if (result.commits.length === 0 && selection.threads.length > 0 && !replies.some((reply) => reply.answered))
  fail('The agent made no commits and answered none of the review threads, so this run did nothing.')

writeJson(REPLIES, replies)
fs.writeFileSync(path.join(outputDir(), SUMMARY), `${result.output.summary}\n`)
