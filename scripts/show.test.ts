import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { openStores } from '../server/storeApi.ts'
import { copyDatabase } from './show.mjs'

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })))

describe('copyDatabase', () => {
  it('copies every store, and a write to the copy leaves the original as it was', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'show-test-'))
    dirs.push(dir)
    const original = openStores(join(dir, 'user.sqlite'), () => new Date())
    original.put('workout-plans', '["mine"]', null)

    await copyDatabase(join(dir, 'user.sqlite'), join(dir, 'copy.sqlite'))
    const copy = openStores(join(dir, 'copy.sqlite'), () => new Date())
    expect(copy.get('workout-plans')).toEqual({ doc: '["mine"]', rev: 1 })

    copy.put('workout-plans', '["changed"]', 1)
    expect(original.get('workout-plans')).toEqual({ doc: '["mine"]', rev: 1 })
    copy.close()
    original.close()
  })
})
