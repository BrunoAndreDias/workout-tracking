import { execFileSync } from 'node:child_process'
import { cpSync, existsSync } from 'node:fs'
import * as path from 'node:path'
import * as sandcastle from '@ai-hero/sandcastle'
import { docker } from '@ai-hero/sandcastle/sandboxes/docker'
import { z } from 'zod'
import { claudeAgent, required } from './agent-workflows/shared/common.ts'
import { IMPLEMENT_PROMPT, localImplementArgs } from './agent-workflows/implement/prompt-args.ts'
import { localReviewArgs, REVIEW_PROMPT } from './agent-workflows/review/prompt-args.ts'
import { LOCAL_EVIDENCE_DIR } from './agent-workflows/shared/screenshots.ts'
import { parsePlan } from './plan.ts'
import type { PlannedIssue } from './plan.ts'

const ENV_FILE = '.sandcastle/.env'
const IMAGE_NAME = 'sandcastle:treino'
const LABEL = 'agent:local'
const MAX_ITERATIONS = 10
const MAX_PARALLEL = 3
const IDLE_TIMEOUT_SECONDS = 60 * 60

if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE)
required('CLAUDE_CODE_OAUTH_TOKEN')
required('GH_TOKEN')

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const gh = (...args: string[]) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })

const runBranch = `sandcastle/run-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}`
git('branch', runBranch, 'HEAD')
console.log(`Every merge of this run lands on ${runBranch}. Review it and merge it to main yourself.`)

const createDockerSandbox = () => docker({ imageName: IMAGE_NAME, env: { WORKOUT_TEST: '1', WORKOUT_DB: '/tmp/treino-agent/workout.sqlite' } })

const workspaceHooks = {
  sandbox: {
    onSandboxReady: [
      { command: 'npm ci', timeoutMs: 15 * 60 * 1000 },
      { command: 'npx playwright install chromium', timeoutMs: 10 * 60 * 1000 },
      { command: '.sandcastle/agent-workflows/shared/verify-smoke.sh 5190', timeoutMs: 2 * 60 * 1000 },
    ],
  },
}

const unmergedCommits = (branch: string) => Number(git('rev-list', '--count', `${runBranch}..${branch}`)) > 0

const issueNumbersSchema = z.array(z.object({ number: z.number() }))

const openLocalIssues = () => new Set(issueNumbersSchema.parse(JSON.parse(gh('issue', 'list', '--state', 'open', '--label', LABEL, '--limit', '100', '--json', 'number'))).map((issue) => issue.number))

const limit = (max: number) => {
  let running = 0
  const queue: (() => void)[] = []
  const release = () => {
    running--
    queue.shift()?.()
  }
  return async <T>(task: () => Promise<T>): Promise<T> => {
    if (running >= max) await new Promise<void>((resolve) => queue.push(resolve))
    running++
    try {
      return await task()
    } finally {
      release()
    }
  }
}

const keepEvidence = (worktree: string, issue: PlannedIssue) => {
  const from = path.join(worktree, LOCAL_EVIDENCE_DIR)
  if (!existsSync(from)) return
  const to = path.join('.sandcastle', 'logs', 'evidence', `issue-${issue.number}`)
  cpSync(from, to, { recursive: true })
  console.log(`  Screenshots for #${issue.number} are in ${to}/.`)
}

const buildAndReview = async (issue: PlannedIssue) => {
  const sandbox = await sandcastle.createSandbox({ sandbox: createDockerSandbox(), branch: issue.branch, baseBranch: runBranch, hooks: workspaceHooks })
  try {
    await sandbox.run({
      name: `Implementer #${issue.number}`,
      agent: claudeAgent('medium'),
      idleTimeoutSeconds: IDLE_TIMEOUT_SECONDS,
      promptFile: IMPLEMENT_PROMPT,
      promptArgs: localImplementArgs(issue),
    })
    if (!unmergedCommits(issue.branch)) return false
    await sandbox.run({
      name: `Reviewer #${issue.number}`,
      agent: claudeAgent('medium'),
      idleTimeoutSeconds: IDLE_TIMEOUT_SECONDS,
      promptFile: REVIEW_PROMPT,
      promptArgs: localReviewArgs(issue, runBranch),
    })
    return true
  } finally {
    keepEvidence(sandbox.worktreePath, issue)
    await sandbox.close()
  }
}

for (let iteration = 1; iteration <= MAX_ITERATIONS; iteration++) {
  console.log(`\n=== Iteration ${iteration}/${MAX_ITERATIONS} ===\n`)

  const plan = await sandcastle.run({
    name: 'Planner',
    agent: claudeAgent('medium'),
    sandbox: createDockerSandbox(),
    branchStrategy: { type: 'merge-to-head' },
    idleTimeoutSeconds: IDLE_TIMEOUT_SECONDS,
    promptFile: './.sandcastle/plan-prompt.md',
    promptArgs: { LABEL },
  })
  const issues = parsePlan(plan.stdout, openLocalIssues())
  if (issues.length === 0) {
    console.log(`No open issue labelled ${LABEL}. Exiting.`)
    break
  }
  for (const issue of issues) console.log(`  #${issue.number}: ${issue.title}, on ${issue.branch}`)

  const slot = limit(MAX_PARALLEL)
  const settled = await Promise.allSettled(issues.map((issue) => slot(() => buildAndReview(issue))))
  settled.forEach((outcome, i) => outcome.status === 'rejected' && console.error(`  ✗ #${issues[i].number} (${issues[i].branch}) failed: ${outcome.reason}`))
  const built = issues.filter((_, i) => {
    const outcome = settled[i]
    return outcome.status === 'fulfilled' && outcome.value
  })
  if (built.length === 0) {
    console.log('No branch has commits. Nothing to merge.')
    continue
  }

  const merger = await sandcastle.createSandbox({ sandbox: createDockerSandbox(), branch: runBranch, hooks: workspaceHooks })
  try {
    await merger.run({
      name: 'Merger',
      agent: claudeAgent('medium'),
      maxIterations: 10,
      idleTimeoutSeconds: IDLE_TIMEOUT_SECONDS,
      promptFile: './.sandcastle/merge-prompt.md',
      promptArgs: {
        RUN_BRANCH: runBranch,
        BRANCHES: built.map((issue) => `- ${issue.branch}`).join('\n'),
        ISSUES: built.map((issue) => `- #${issue.number}: ${issue.title}`).join('\n'),
      },
    })
  } finally {
    await merger.close()
  }

  for (const issue of built.filter((issue) => !unmergedCommits(issue.branch))) {
    gh('issue', 'edit', String(issue.number), '--remove-label', LABEL)
    gh('issue', 'comment', String(issue.number), '--body', `Built and reviewed by the local Sandcastle loop, merged into \`${runBranch}\`. It closes when that branch reaches main.`)
  }
}

console.log(`\nAll done. Review ${runBranch}, then merge it to main.`)
