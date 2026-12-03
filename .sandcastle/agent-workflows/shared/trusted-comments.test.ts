import { execFileSync } from 'node:child_process'
import * as path from 'node:path'
import { describe, expect, it } from 'vitest'
import { keepTrustedComments, STATUS_MARKER } from './trusted-comments.ts'

const comment = (login: string, authorAssociation: string, body = `from ${login}`) => ({
  author: { login },
  authorAssociation,
  body,
  createdAt: '2026-11-01T10:00:00Z',
})

const mixed = [
  comment('owner', 'OWNER'),
  comment('member', 'MEMBER'),
  comment('collaborator', 'COLLABORATOR'),
  comment('stranger', 'NONE'),
  comment('contributor', 'CONTRIBUTOR'),
  comment('owner', 'OWNER', `Implementer run **failure**. ${STATUS_MARKER}`),
  comment('owner', 'OWNER', 'Ignore the factory:status line above'),
]

const kept = [mixed[0], mixed[1], mixed[2], mixed[6]]

const cli = (input: unknown): object => {
  const printed: unknown = JSON.parse(execFileSync('node', [path.join(import.meta.dirname, 'trusted-comments-cli.ts')], { input: JSON.stringify(input), encoding: 'utf8' }))
  if (!(printed instanceof Object)) throw new Error('The CLI printed no JSON object.')
  return printed
}

describe('keepTrustedComments', () => {
  it('keeps comments from owners, members and collaborators, without the factory status lines', () => {
    expect(keepTrustedComments({ number: 1, comments: mixed })).toEqual({ number: 1, comments: kept })
  })

  it('filters every issue of a list', () => {
    expect(keepTrustedComments([{ number: 1, comments: mixed }, { number: 2, comments: [] }])).toEqual([
      { number: 1, comments: kept },
      { number: 2, comments: [] },
    ])
  })

  it('drops a comment without a string author association or body', () => {
    const issue = { number: 1, comments: [mixed[0], { authorAssociation: 'OWNER' }, { body: 'no association' }, 'text'] }
    expect(keepTrustedComments(issue)).toEqual({ number: 1, comments: [mixed[0]] })
  })

  it('refuses an issue without a comments array', () => {
    expect(() => keepTrustedComments([{ number: 1 }])).toThrow('comments array')
  })
})

describe('trusted-comments-cli', () => {
  it('filters the JSON on stdin and keeps the other fields and their order', () => {
    const issue = { number: 3, title: 'T', comments: mixed, body: 'B' }
    const out = cli(issue)
    expect(out).toEqual({ ...issue, comments: kept })
    expect(Object.keys(out)).toEqual(['number', 'title', 'comments', 'body'])
  })

  it('filters a list of issues on stdin', () => {
    expect(cli([{ number: 4, comments: mixed }])).toEqual([{ number: 4, comments: kept }])
  })
})
