import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { stampIsFresh, workingTree, writeStamp } from './check-stamp.ts'

let repo = ''
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', env })
const write = (file: string, text: string) => fs.writeFileSync(path.join(repo, file), text)

beforeEach(() => {
  repo = fs.mkdtempSync(path.join(os.tmpdir(), 'stamp-repo-'))
  git('init', '-q')
  git('config', 'user.email', 'test@example.com')
  git('config', 'user.name', 'test')
  write('a.txt', 'one\n')
  git('add', '.')
  git('commit', '-qm', 'first')
})

describe('the check stamp', () => {
  it('is fresh once the checked changes are committed as they were', () => {
    write('a.txt', 'two\n')
    write('b.txt', 'new\n')
    writeStamp(repo, env)
    git('add', '.')
    git('commit', '-qm', 'second')

    expect(stampIsFresh(repo, env)).toBe(true)
    expect(workingTree(repo, env)).toBe(git('rev-parse', 'HEAD^{tree}').trim())
  })

  it('goes stale when a file changes after the check', () => {
    writeStamp(repo, env)
    write('a.txt', 'changed\n')

    expect(stampIsFresh(repo, env)).toBe(false)
  })

  it('is stale when no check ever passed', () => {
    expect(stampIsFresh(repo, env)).toBe(false)
  })

  it('ignores what .gitignore leaves out', () => {
    write('.gitignore', 'out/\n')
    git('add', '.')
    git('commit', '-qm', 'ignore')
    writeStamp(repo, env)
    fs.mkdirSync(path.join(repo, 'out'))
    write('out/build.js', 'x')

    expect(stampIsFresh(repo, env)).toBe(true)
  })

  it('leaves the real index alone', () => {
    write('a.txt', 'unstaged\n')
    writeStamp(repo, env)

    expect(git('status', '--porcelain')).toBe(' M a.txt\n')
  })
})
