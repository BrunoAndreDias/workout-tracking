import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { writeStamp } from '../.sandcastle/agent-workflows/shared/check-stamp.ts'
import { ship, ShipStop, type PullRequest, type ShipSteps } from './ship.ts'

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })))

const git = (cwd: string, ...args: string[]): string => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

function clone(origin: string, dir: string): string {
  git(origin, 'clone', '-q', origin, dir)
  git(dir, 'config', 'user.name', 'Test')
  git(dir, 'config', 'user.email', 'test@example.com')
  git(dir, 'config', 'commit.gpgsign', 'false')
  git(dir, 'config', 'core.hooksPath', '/dev/null')
  return dir
}

function commitFile(cwd: string, file: string, text: string, message: string): void {
  writeFileSync(join(cwd, file), text)
  git(cwd, 'add', file)
  git(cwd, 'commit', '-q', '-m', message)
}

function setup(): { work: string; other: string } {
  const root = mkdtempSync(join(tmpdir(), 'ship-test-'))
  dirs.push(root)
  const origin = join(root, 'origin.git')
  git(root, 'init', '-q', '--bare', '-b', 'main', origin)
  const seed = clone(origin, join(root, 'seed'))
  commitFile(seed, 'shared.txt', 'base\n', 'Start')
  git(seed, 'push', '-q', 'origin', 'main')
  const work = clone(origin, join(root, 'work'))
  git(work, 'switch', '-q', '-c', 'feature')
  return { work, other: seed }
}

// A main checkout with installed packages and a linked worktree on a feature branch, as link-node-modules.sh leaves it.
function setupWorktree(nodeModules: 'linked' | 'own'): { worktree: string; other: string } {
  const root = mkdtempSync(join(tmpdir(), 'ship-test-'))
  dirs.push(root)
  const origin = join(root, 'origin.git')
  git(root, 'init', '-q', '--bare', '-b', 'main', origin)
  const seed = clone(origin, join(root, 'seed'))
  writeFileSync(join(seed, '.gitignore'), 'node_modules\n')
  git(seed, 'add', '.gitignore')
  commitFile(seed, 'package-lock.json', 'lock v1\n', 'Start')
  git(seed, 'push', '-q', 'origin', 'main')
  const main = clone(origin, join(root, 'main'))
  mkdirSync(join(main, 'node_modules'))
  const worktree = join(root, 'worktree')
  git(main, 'worktree', 'add', '-q', '-b', 'feature', worktree)
  if (nodeModules === 'linked') symlinkSync(join(main, 'node_modules'), join(worktree, 'node_modules'))
  else mkdirSync(join(worktree, 'node_modules'))
  return { worktree, other: seed }
}

function moveMainLock(other: string): void {
  commitFile(other, 'package-lock.json', 'lock v2\n', 'Bump a package')
  git(other, 'push', '-q', 'origin', 'main')
}

function recordingSteps(checkPasses: boolean): ShipSteps & { checkedTrees: string[]; prs: PullRequest[] } {
  const checkedTrees: string[] = []
  const prs: PullRequest[] = []
  return {
    checkedTrees,
    prs,
    check: (cwd) => {
      checkedTrees.push(git(cwd, 'ls-files'))
      return checkPasses
    },
    pullRequest: (_cwd, pr) => {
      prs.push(pr)
      return 'https://github.com/owner/repo/pull/1'
    },
  }
}

describe('ship', () => {
  it('commits the work, merges the newer main before the check, pushes and opens the PR from the last commit', () => {
    const { work, other } = setup()
    commitFile(other, 'news.txt', 'from main\n', 'Main moved')
    git(other, 'push', '-q', 'origin', 'main')
    writeFileSync(join(work, 'feature.txt'), 'work\n')
    const steps = recordingSteps(true)

    const url = ship({ cwd: work, commitArgs: ['-m', 'Add the feature\n\nWhy it matters.'], title: null, body: null }, steps)

    expect(url).toBe('https://github.com/owner/repo/pull/1')
    expect(steps.checkedTrees).toEqual(['feature.txt\nnews.txt\nshared.txt'])
    expect(git(work, 'ls-tree', '--name-only', 'origin/feature')).toBe('feature.txt\nnews.txt\nshared.txt')
    expect(steps.prs).toEqual([{ branch: 'feature', title: 'Add the feature', body: 'Why it matters.' }])
  })

  it('stops on a conflict with main without running the check or pushing', () => {
    const { work, other } = setup()
    commitFile(other, 'shared.txt', 'main side\n', 'Main edit')
    git(other, 'push', '-q', 'origin', 'main')
    writeFileSync(join(work, 'shared.txt'), 'branch side\n')
    const steps = recordingSteps(true)

    expect(() => ship({ cwd: work, commitArgs: ['-m', 'Branch edit'], title: null, body: null }, steps)).toThrow(/conflicts in:\nshared\.txt/)
    expect(steps.checkedTrees).toEqual([])
    expect(git(work, 'ls-remote', '--heads', 'origin', 'feature')).toBe('')
  })

  it('pushes nothing when the check fails', () => {
    const { work } = setup()
    writeFileSync(join(work, 'feature.txt'), 'work\n')
    const steps = recordingSteps(false)

    expect(() => ship({ cwd: work, commitArgs: ['-m', 'Add'], title: null, body: null }, steps)).toThrow(ShipStop)
    expect(git(work, 'ls-remote', '--heads', 'origin', 'feature')).toBe('')
    expect(steps.prs).toEqual([])
  })

  it('skips the check when it already passed on the same tree', () => {
    const { work } = setup()
    commitFile(work, 'feature.txt', 'work\n', 'Add')
    writeStamp(work)
    const steps = recordingSteps(true)

    ship({ cwd: work, commitArgs: null, title: 'Given title', body: 'Given body' }, steps)

    expect(steps.checkedTrees).toEqual([])
    expect(steps.prs).toEqual([{ branch: 'feature', title: 'Given title', body: 'Given body' }])
  })

  it('stops before the check when the merge leaves the worktree a lock file its linked node_modules does not match', () => {
    const { worktree, other } = setupWorktree('linked')
    moveMainLock(other)
    writeFileSync(join(worktree, 'feature.txt'), 'work\n')
    const steps = recordingSteps(true)

    expect(() => ship({ cwd: worktree, commitArgs: ['-m', 'Add'], title: null, body: null }, steps)).toThrow(
      /package-lock\.json differs from the main checkout's[\s\S]*rm node_modules[\s\S]*npm ci/,
    )
    expect(steps.checkedTrees).toEqual([])
    expect(git(worktree, 'ls-remote', '--heads', 'origin', 'feature')).toBe('')
  })

  it('ships through the linked node_modules when the lock file matches the main checkout', () => {
    const { worktree } = setupWorktree('linked')
    writeFileSync(join(worktree, 'feature.txt'), 'work\n')
    const steps = recordingSteps(true)

    ship({ cwd: worktree, commitArgs: ['-m', 'Add'], title: null, body: null }, steps)

    expect(steps.checkedTrees).toEqual(['.gitignore\nfeature.txt\npackage-lock.json'])
  })

  it('ships a worktree with a lock file of its own once it has its own node_modules', () => {
    const { worktree, other } = setupWorktree('own')
    moveMainLock(other)
    writeFileSync(join(worktree, 'feature.txt'), 'work\n')
    const steps = recordingSteps(true)

    ship({ cwd: worktree, commitArgs: ['-m', 'Add'], title: null, body: null }, steps)

    expect(steps.checkedTrees).toEqual(['.gitignore\nfeature.txt\npackage-lock.json'])
    expect(git(worktree, 'show', 'origin/feature:package-lock.json')).toBe('lock v2')
  })

  it('refuses uncommitted work without a commit message', () => {
    const { work } = setup()
    writeFileSync(join(work, 'feature.txt'), 'work\n')

    expect(() => ship({ cwd: work, commitArgs: null, title: null, body: null }, recordingSteps(true))).toThrow(/-m "message"/)
    expect(existsSync(join(work, 'feature.txt'))).toBe(true)
  })
})
