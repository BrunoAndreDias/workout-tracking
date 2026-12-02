import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as sandcastle from '@ai-hero/sandcastle'
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox'
import * as path from 'node:path'
import { claudeAgent, fail, FINDING_MARKER, outputDir, required, withFailureReason, writeJson } from '../shared/common.ts'
import { extractionPrompt } from '../shared/extraction-prompt.ts'
import { resumeUntilValid } from '../shared/resume-until-valid.ts'
import { runWithExtraction } from '../shared/run-with-extraction.ts'
import { evidenceFiles, screenshotTable } from '../shared/screenshots.ts'
import { diffLines } from './diff-lines.ts'
import { addLeftFindings } from './left-findings.ts'
import { actionsReviewArgs, REVIEW_PROMPT } from './prompt-args.ts'
import { reviewSchema } from './review-schema.ts'
import { verdictFeedback, verdictProblems } from './verdict.ts'

const BASE_REF = required('BASE_REF')
const VERDICT = '/tmp/review-verdict.md'
const VERDICT_RETRIES = 1

const promptArgs = actionsReviewArgs({ prNumber: required('PR_NUMBER'), branch: required('BRANCH'), baseRef: BASE_REF })

const result = await withFailureReason('The review agent stopped', () =>
  runWithExtraction({
    name: 'review',
    agent: claudeAgent(),
    sandbox: noSandbox(),
    logging: { type: 'stdout' },
    promptFile: REVIEW_PROMPT,
    promptArgs,
    output: sandcastle.Output.object({ tag: 'comments', schema: reviewSchema }),
    extractionPrompt: extractionPrompt('comments', reviewSchema),
  }),
)

const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

const hunks = diffLines(git('diff', `origin/${BASE_REF}...HEAD`))
const found = result.output.comments
const inDiff = ({ path, line }: { path: string; line: number }) => hunks.get(path)?.has(line) ?? false
const posted = found.filter(inDiff)
const dropped = found.filter((comment) => !inDiff(comment))
for (const { path, line } of dropped) console.error(`${path}:${line} is not in the diff: the finding goes in the verdict.`)

const readVerdict = () => (fs.existsSync(VERDICT) ? fs.readFileSync(VERDICT, 'utf8') : undefined)

const problems = await withFailureReason('The review agent stopped while fixing its verdict', () =>
  resumeUntilValid({
    name: 'review',
    agent: claudeAgent(),
    sandbox: noSandbox(),
    logging: { type: 'stdout' },
    produced: result,
    check: () => verdictProblems(readVerdict()),
    feedback: ({ problems, retry, maxRetries }) => verdictFeedback(VERDICT, problems, retry, maxRetries),
    maxRetries: VERDICT_RETRIES,
  }),
)
if (problems.length > 0) fail([`${VERDICT} still fails its check after ${VERDICT_RETRIES} retry:`, '', ...problems.map((problem) => `- ${problem}`)].join('\n'))

fs.writeFileSync(VERDICT, addLeftFindings(fs.readFileSync(VERDICT, 'utf8'), posted, dropped))

fs.writeFileSync(path.join(outputDir(), 'review-shots.md'), screenshotTable(evidenceFiles()))

writeJson('review-payload.json', {
  commit_id: git('rev-parse', 'HEAD').trim(),
  event: 'COMMENT',
  comments: posted.map(({ path, line, body }) => ({ path, line, body: `${body}\n\n${FINDING_MARKER}`, side: 'RIGHT' })),
})
