import { describe, expect, it } from 'vitest'
import { connectionStatus, connectionStep, isPending, sendable, storeStep } from '../syncState.ts'
import type { Connection, Reach, StoreEvent, StoreSync } from '../syncState.ts'

const BASE = { rev: 1, hash: 'h1' }
const NEWER = { rev: 2, hash: 'h2' }

const ALL: Record<StoreSync['kind'], StoreSync> = {
  unknown: { kind: 'unknown' },
  inStep: { kind: 'inStep', base: BASE },
  changed: { kind: 'changed', base: BASE },
  sending: { kind: 'sending', base: BASE },
  conflict: { kind: 'conflict', cause: 'serverChanged', base: BASE, pending: true },
  refused: { kind: 'refused', base: BASE },
  unread: { kind: 'unread', base: BASE, pending: false },
}

const after = (store: StoreSync, ...events: StoreEvent[]) => events.reduce(storeStep, store)

describe('a store’s sync state', () => {
  it('can be sent only when changed, so a conflict, a refusal, an unread store or a send in flight is never sent', () => {
    expect(Object.values(ALL).filter(sendable)).toEqual([ALL.changed])
  })

  it('waits to be sent from an edit until the server takes the text it sent', () => {
    const sending = after(ALL.inStep, { kind: 'edited' }, { kind: 'sendStarted' })
    expect(sending).toEqual({ kind: 'sending', base: BASE })
    expect(after(sending, { kind: 'saved', base: NEWER, unchanged: true })).toEqual({ kind: 'inStep', base: NEWER })
    expect(after(sending, { kind: 'saved', base: NEWER, unchanged: false })).toEqual({ kind: 'changed', base: NEWER })
  })

  it('stays sending through an edit made during the send', () => {
    expect(after(ALL.sending, { kind: 'edited' })).toEqual(ALL.sending)
  })

  it('goes back to changed on the same base when a send gets no answer', () => {
    expect(after(ALL.sending, { kind: 'unsent' })).toEqual(ALL.changed)
  })

  it('becomes a conflict or a refusal from the server’s answer, and stays pending in both', () => {
    const conflict = after(ALL.sending, { kind: 'serverChanged' })
    const refused = after(ALL.sending, { kind: 'refused' })
    expect(conflict).toEqual({ kind: 'conflict', cause: 'serverChanged', base: BASE, pending: true })
    expect(refused).toEqual({ kind: 'refused', base: BASE })
    expect([conflict, refused].map(isPending)).toEqual([true, true])
    expect(after(refused, { kind: 'edited' })).toEqual(refused)
  })

  it('remembers whether an unread store waited to be sent, and keeps a later edit pending', () => {
    expect(after(ALL.changed, { kind: 'readRefused' })).toEqual({ kind: 'unread', base: BASE, pending: true })
    expect(after(ALL.inStep, { kind: 'readRefused' })).toEqual({ kind: 'unread', base: BASE, pending: false })
    expect(after(ALL.unread, { kind: 'edited' })).toEqual({ kind: 'unread', base: BASE, pending: true })
    expect(after(ALL.unread, { kind: 'took', base: NEWER })).toEqual(ALL.unread)
  })

  it('takes the server’s copy only from a store that holds no conflict, refusal or unread text', () => {
    for (const store of [ALL.unknown, ALL.inStep, ALL.changed]) expect(after(store, { kind: 'took', base: NEWER })).toEqual({ kind: 'inStep', base: NEWER })
    for (const store of [ALL.conflict, ALL.refused, ALL.unread]) expect(after(store, { kind: 'took', base: NEWER })).toEqual(store)
  })

  it('blocks a store the server is ahead of, or whose copy the storage had no room for, keeping whether it was pending', () => {
    expect(after(ALL.inStep, { kind: 'serverAhead' })).toEqual({ kind: 'conflict', cause: 'serverAhead', base: BASE, pending: false })
    expect(after(ALL.changed, { kind: 'noRoomToTake' })).toEqual({ kind: 'conflict', cause: 'noRoomToTake', base: BASE, pending: true })
  })

  it('forgets the base of a store the server lacks and waits to send it', () => {
    expect(after(ALL.inStep, { kind: 'serverLacks' })).toEqual({ kind: 'changed', base: null })
  })

  it('leaves nothing blocked once conflicts are dropped', () => {
    const conflicts: StoreSync[] = [
      ALL.conflict,
      { kind: 'conflict', cause: 'noRoomToTake', base: BASE, pending: false },
      { kind: 'conflict', cause: 'serverAhead', base: BASE, pending: true },
    ]
    for (const conflict of conflicts) expect(after(conflict, { kind: 'dropped' })).toEqual({ kind: 'unknown' })
    expect(after({ kind: 'conflict', cause: 'serverAhead', base: BASE, pending: false }, { kind: 'dropped' })).toEqual(ALL.inStep)
    expect(after(ALL.conflict, { kind: 'dropped' }, { kind: 'edited' })).toEqual({ kind: 'changed', base: null })
  })

  it('leaves a missing text unpending on its base', () => {
    expect(after(ALL.changed, { kind: 'gone' })).toEqual(ALL.inStep)
    expect(after({ kind: 'changed', base: null }, { kind: 'gone' })).toEqual(ALL.unknown)
  })
})

describe('the connection', () => {
  const run = (...reaches: Reach[]): Connection => reaches.reduce(connectionStep, { kind: 'opening' })

  it('is reconciled only once a list was taken, and keeps that through later outages', () => {
    expect(run('unreachable')).toEqual({ kind: 'unreachable', reconciled: false })
    expect(run('broken', 'unreachable')).toEqual({ kind: 'unreachable', reconciled: false })
    expect(run('unreachable', 'listed')).toEqual({ kind: 'connected', reconciled: true })
    expect(run('listed', 'broken')).toEqual({ kind: 'broken', reconciled: true })
    expect(run('listed', 'unreachable', 'answered')).toEqual({ kind: 'connected', reconciled: true })
  })

  it('does not count a send’s answer as having taken the server’s copies', () => {
    expect(run('answered')).toEqual({ kind: 'connected', reconciled: false })
  })

  it('reads as connected while opening, offline when unreachable and broken when the server answered with an error', () => {
    expect([run(), run('listed'), run('unreachable'), run('broken')].map(connectionStatus)).toEqual(['connected', 'connected', 'offline', 'broken'])
  })
})
