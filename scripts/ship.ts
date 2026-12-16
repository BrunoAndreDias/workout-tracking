import { spawnSync } from 'node:child_process'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { stampIsFresh } from '../.sandcastle/agent-workflows/shared/check-stamp.ts'
import { cliArgs, failUsage } from './cliArgs.ts'

export interface ShipOptions {
  cwd: string
  commitArgs: string[] | null
  title: string | null
  body: string | null
}

export interface PullRequest {
  branch: string
  title: string
  body: string
}

export interface ShipSteps {
  check: (cwd: string) => boolean
  pullRequest: (cwd: string, pr: PullRequest) => string
}

export class ShipStop extends Error {}

function run(cwd: string, command: string, args: string[]): { ok: boolean; out: string } {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' })
  return { ok: result.status === 0, out: `${result.stdout ?? ''}${result.stderr ?? ''}`.trim() }
}

function git(cwd: string, args: string[]): string {
  const result = run(cwd, 'git', args)
  if (!result.ok) throw new ShipStop(`git ${args.join(' ')} failed:\n${result.out}`)
  return result.out
}

function realPath(path: string): string | null {
  try {
    return realpathSync(path)
  } catch {
    return null
  }
}

function readText(path: string): string | null {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return null
  }
}

// scripts/link-node-modules.sh links a worktree's node_modules to the main checkout's. Those packages match
// the main checkout's package-lock.json, so a worktree whose lock differs would run the check against the wrong ones.
function stopOnBorrowedDependencies(cwd: string): void {
  const modules = join(cwd, 'node_modules')
  if (lstatSync(modules, { throwIfNoEntry: false })?.isSymbolicLink() !== true) return
  const main = dirname(git(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']))
  const target = realPath(modules)
  if (target === null || target !== realPath(join(main, 'node_modules'))) return
  if (readText(join(cwd, 'package-lock.json')) === readText(join(main, 'package-lock.json'))) return
  throw new ShipStop(
    [
      `This worktree's package-lock.json differs from the main checkout's (${main}), but its node_modules links to the main checkout's, so npm run check would run against the wrong packages. Nothing was pushed.`,
      'Install the worktree its own packages: run rm node_modules (it removes only the link), then npm ci, in this worktree. Then run npm run ship again.',
      'Do not run npm ci or npm install while node_modules is still the link: it would change the main checkout\'s packages.',
    ].join('\n'),
  )
}

export function ship(options: ShipOptions, steps: ShipSteps): string {
  const { cwd } = options
  const branch = run(cwd, 'git', ['symbolic-ref', '--short', '-q', 'HEAD']).out
  if (branch === '' || branch === 'main') throw new ShipStop('Run ship on a feature branch, not main or a detached HEAD.')

  const dirty = git(cwd, ['status', '--porcelain']) !== ''
  if (dirty && options.commitArgs === null) {
    throw new ShipStop('The tree has uncommitted changes. Pass -m "message" or -F <file> to commit them, or commit them first.')
  }
  if (!dirty && options.commitArgs !== null) throw new ShipStop('Nothing to commit. Run ship without -m or -F.')
  if (options.commitArgs !== null) {
    git(cwd, ['add', '--all'])
    git(cwd, ['commit', '--no-verify', ...options.commitArgs])
  }

  git(cwd, ['fetch', 'origin'])
  if (!run(cwd, 'git', ['merge-base', '--is-ancestor', 'origin/main', 'HEAD']).ok) {
    const merge = run(cwd, 'git', ['merge', '--no-edit', 'origin/main'])
    if (!merge.ok) {
      const conflicts = git(cwd, ['diff', '--name-only', '--diff-filter=U'])
      if (conflicts === '') throw new ShipStop(`git merge origin/main failed:\n${merge.out}`)
      throw new ShipStop(`Merging origin/main conflicts in:\n${conflicts}\nResolve them, run git add and git commit --no-edit, then run npm run ship again.`)
    }
  }

  stopOnBorrowedDependencies(cwd)

  if (!stampIsFresh(cwd) && !steps.check(cwd)) {
    throw new ShipStop('npm run check failed, so nothing was pushed. Fix it, then run npm run ship -m "message" again.')
  }

  const push = run(cwd, 'git', ['push', '-u', 'origin', 'HEAD'])
  if (!push.ok) throw new ShipStop(`git push failed:\n${push.out}`)

  const [subject = '', body = ''] = git(cwd, ['log', '-1', '--no-merges', '--format=%s%x00%b']).split('\0')
  return steps.pullRequest(cwd, { branch, title: options.title ?? subject, body: options.body ?? body.trim() })
}

const realSteps: ShipSteps = {
  check: (cwd) => spawnSync('npm', ['run', 'check'], { cwd, stdio: 'inherit' }).status === 0,
  pullRequest: (cwd, pr) => {
    const open = run(cwd, 'gh', ['pr', 'list', '--head', pr.branch, '--state', 'open', '--json', 'url', '--jq', '.[0].url'])
    if (open.ok && open.out !== '') return open.out
    const created = run(cwd, 'gh', ['pr', 'create', '--base', 'main', '--head', pr.branch, '--title', pr.title, '--body', pr.body])
    if (!created.ok) throw new ShipStop(`gh pr create failed:\n${created.out}`)
    return created.out.split('\n').at(-1) ?? created.out
  },
}

if (import.meta.main) {
  const USAGE = 'npm run ship -- [-m <message> | -F <file>] [--title <title>] [--body-file <file>]'
  const { values } = cliArgs(USAGE, {
    options: {
      message: { type: 'string', short: 'm' },
      file: { type: 'string', short: 'F' },
      title: { type: 'string' },
      'body-file': { type: 'string' },
    },
  })
  if (values.message !== undefined && values.file !== undefined) failUsage(USAGE, 'Pass -m or -F, not both.')
  const commitArgs = values.message !== undefined ? ['-m', values.message] : values.file !== undefined ? ['-F', values.file] : null
  if (spawnSync('scripts/link-node-modules.sh', { stdio: 'inherit' }).status !== 0) process.exit(1)
  try {
    const url = ship(
      {
        cwd: process.cwd(),
        commitArgs,
        title: values.title ?? null,
        body: values['body-file'] !== undefined ? readFileSync(values['body-file'], 'utf8') : null,
      },
      realSteps,
    )
    console.log(url)
  } catch (e) {
    if (!(e instanceof ShipStop)) throw e
    console.error(e.message)
    process.exit(1)
  }
}
