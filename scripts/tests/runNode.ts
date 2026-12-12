import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll } from 'vitest'

interface NodeRun {
  readonly status: number | null
  readonly stdout: string
  readonly stderr: string
  readonly written: string[]
}

const dirs: string[] = []
afterAll(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })))

export function tempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  dirs.push(dir)
  return dir
}

export function runNode(args: string[], env: Record<string, string> = {}, folders: string[] = []): Promise<NodeRun> {
  const cwd = tempDir('run-node-test-')
  folders.forEach((folder) => mkdirSync(join(cwd, folder)))
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, APP_URL: '', WORKOUT_DB: '', E2E_PORT: '', ...env } })
  let stdout = ''
  let stderr = ''
  child.stdout.on('data', (d) => (stdout += d))
  child.stderr.on('data', (d) => (stderr += d))
  return new Promise((done, fail) => {
    child.once('error', fail)
    child.once('close', (status) => done({ status, stdout, stderr, written: readdirSync(cwd) }))
  })
}
