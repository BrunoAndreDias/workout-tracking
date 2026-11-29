import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

const git = (cwd: string, args: string[], env: NodeJS.ProcessEnv = process.env): string =>
  execFileSync('git', args, { cwd, encoding: 'utf8', env }).trim()

const stampFile = (cwd: string, env: NodeJS.ProcessEnv): string => path.resolve(cwd, git(cwd, ['rev-parse', '--git-path', 'treino-check-passed'], env))

export function workingTree(cwd: string, env: NodeJS.ProcessEnv = process.env): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-stamp-'))
  const indexEnv = { ...env, GIT_INDEX_FILE: path.join(dir, 'index') }
  try {
    git(cwd, ['read-tree', 'HEAD'], indexEnv)
    git(cwd, ['add', '--all'], indexEnv)
    return git(cwd, ['write-tree'], indexEnv)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

export const writeStamp = (cwd: string, env: NodeJS.ProcessEnv = process.env): void =>
  fs.writeFileSync(stampFile(cwd, env), `${workingTree(cwd, env)}\n`)

export function stampIsFresh(cwd: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const file = stampFile(cwd, env)
  return fs.existsSync(file) && fs.readFileSync(file, 'utf8').trim() === workingTree(cwd, env)
}
