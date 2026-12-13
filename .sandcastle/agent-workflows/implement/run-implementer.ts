import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as sandcastle from '@ai-hero/sandcastle'
import type { PromptArgs } from '@ai-hero/sandcastle'
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox'
import { resumeUntilFileValid } from '../shared/checked-file.ts'
import { claudeAgent, withFailureReason } from '../shared/common.ts'
import { prBodyProblems } from '../shared/pr-body.ts'
import { evidenceFiles, missingScreenshots, screenshotTable, withScreenshotTable, withScreenshotWarning } from '../shared/screenshots.ts'
import { PR_BODY } from './prompt-args.ts'

const MAX_RETRIES = 2

type Implementer = {
  readonly name: string
  readonly promptFile: string
  readonly promptArgs: PromptArgs
  readonly diffBase: string
}

export async function runImplementer({ name, promptFile, promptArgs, diffBase }: Implementer): Promise<void> {
  const options = { name, agent: claudeAgent(), sandbox: noSandbox(), logging: { type: 'stdout' as const } }

  const produced = await withFailureReason('The implementer agent stopped', () => sandcastle.run({ ...options, promptFile, promptArgs }))

  const bodyProblems = () => prBodyProblems(fs.existsSync(PR_BODY) ? fs.readFileSync(PR_BODY, 'utf8') : '')

  await resumeUntilFileValid({
    ...options,
    produced,
    check: bodyProblems,
    file: { path: PR_BODY, noun: 'pull request body', format: "the `pr-body` skill's template" },
    stopped: 'The implementer agent stopped while fixing the pull request body',
    maxRetries: MAX_RETRIES,
  })

  const changed = execFileSync('git', ['diff', '--name-only', `${diffBase}...HEAD`], { encoding: 'utf8' }).split('\n').filter(Boolean)
  if (missingScreenshots(changed, evidenceFiles())) {
    console.error('The change touches src/ui/ or src/styles/ and /tmp/evidence/ has no PNG, so the pull request body says so.')
    fs.writeFileSync(PR_BODY, withScreenshotWarning(fs.readFileSync(PR_BODY, 'utf8')))
  }
  fs.writeFileSync(PR_BODY, withScreenshotTable(fs.readFileSync(PR_BODY, 'utf8'), screenshotTable(evidenceFiles())))
}
