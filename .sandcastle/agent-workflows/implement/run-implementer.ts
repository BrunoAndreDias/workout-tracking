import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as sandcastle from '@ai-hero/sandcastle'
import type { PromptArgs } from '@ai-hero/sandcastle'
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox'
import { claudeAgent, fail, withFailureReason } from '../shared/common.ts'
import { prBodyFeedback, prBodyProblems } from '../shared/pr-body.ts'
import { resumeUntilValid } from '../shared/resume-until-valid.ts'
import { evidenceFiles, missingScreenshots, screenshotTable, withScreenshotTable, withScreenshotWarning } from '../shared/screenshots.ts'
import { PR_BODY } from './prompt-args.ts'

const MAX_RETRIES = 2

type Implementer = {
  readonly name: string
  readonly prompt: { readonly promptFile: string } | { readonly prompt: string }
  readonly promptArgs: PromptArgs
  readonly diffBase: string
}

export async function runImplementer({ name, prompt, promptArgs, diffBase }: Implementer): Promise<void> {
  const options = { name, agent: claudeAgent(), sandbox: noSandbox(), logging: { type: 'stdout' as const } }

  const produced = await withFailureReason('The implementer agent stopped', () => sandcastle.run({ ...options, ...prompt, promptArgs }))

  const bodyProblems = () => prBodyProblems(fs.existsSync(PR_BODY) ? fs.readFileSync(PR_BODY, 'utf8') : '')

  const problems = await withFailureReason('The implementer agent stopped while fixing the pull request body', () =>
    resumeUntilValid({
      ...options,
      produced,
      check: bodyProblems,
      feedback: ({ problems, retry, maxRetries }) => prBodyFeedback(PR_BODY, problems, retry, maxRetries),
      maxRetries: MAX_RETRIES,
    }),
  )
  if (problems.length > 0) fail([`${PR_BODY} still fails its check after ${MAX_RETRIES} retries:`, '', ...problems.map((problem) => `- ${problem}`)].join('\n'))

  const changed = execFileSync('git', ['diff', '--name-only', `${diffBase}...HEAD`], { encoding: 'utf8' }).split('\n').filter(Boolean)
  if (missingScreenshots(changed, evidenceFiles())) {
    console.error('The change touches src/ui/ or src/styles/ and /tmp/evidence/ has no PNG, so the pull request body says so.')
    fs.writeFileSync(PR_BODY, withScreenshotWarning(fs.readFileSync(PR_BODY, 'utf8')))
  }
  fs.writeFileSync(PR_BODY, withScreenshotTable(fs.readFileSync(PR_BODY, 'utf8'), screenshotTable(evidenceFiles())))
}
