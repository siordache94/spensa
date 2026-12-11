import { describe, expect, it } from 'vitest'
import type { PantryEvents } from '../domain/replay.ts'
import { expiringForReminder, expiryPush, isGone, listChangePush, listRecipients, localClock, reminderDue, whenLabel } from './notify.ts'
describe('listChangePush', () => {
  it('words a combined change like the in-app toast', () => {
    expect(listChangePush('Anna', ['need-a'], ['need-a', 'need-b', 'item-1'], new Set())).toEqual({
      title: 'Spensa', body: 'Anna changed the list: 2 added', kind: 'list', url: '/shop',
    })
    expect(listChangePush('Anna', ['need-a', 'need-c'], ['need-b'], new Set())?.body).toBe('Anna changed the list: 1 added, 2 removed')
  })
  it('does not count items that left the list because they were bought', () => {
    expect(listChangePush('Anna', ['need-a', 'item-1'], ['item-1'], new Set(['need-a']))).toBeNull()
    expect(listChangePush('Anna', ['need-a', 'need-b'], ['need-b'], new Set(['need-a']))).toBeNull()
  })
  it('is null when added and removed again inside the window', () => {
    expect(listChangePush('Anna', ['need-a'], ['need-a'], new Set())).toBeNull()
  })
})
describe('listRecipients', () => {
  it('never includes the author', () => {
    expect(listRecipients(['anna', 'ben'], ['anna'])).toEqual(['ben'])
    expect(listRecipients(['anna', 'ben'], ['ben', 'ben'])).toEqual(['anna'])
  })
  it('notifies nobody when both wrote in one window, or the author is unknown', () => {
    expect(listRecipients(['anna', 'ben'], ['anna', 'ben'])).toEqual([])
    expect(listRecipients(['anna', 'ben'], [])).toEqual([])
  })
})
describe('reminderDue', () => {
  const rome = 'Europe/Rome'
  it('is due from the chosen household-local time, once per day', () => {
    expect(reminderDue(new Date('2026-11-25T07:59:00Z'), rome, '09:00', null)).toBe(false)
    expect(reminderDue(new Date('2026-11-25T08:00:00Z'), rome, '09:00', null)).toBe(true)
    expect(reminderDue(new Date('2026-11-25T08:00:00Z'), rome, '09:00', '2026-11-25')).toBe(false)
    expect(reminderDue(new Date('2026-11-25T08:00:00Z'), rome, '09:00', '2026-11-24')).toBe(true)
  })
  it('is never due when Off', () => {
    expect(reminderDue(new Date('2026-11-25T08:00:00Z'), rome, null, null)).toBe(false)
  })
  it('does not fire hours after the chosen time (turned on in the afternoon)', () => {
    expect(reminderDue(new Date('2026-11-25T08:00:00Z'), rome, '09:00', null)).toBe(true)
    expect(reminderDue(new Date('2026-11-25T13:00:00Z'), rome, '09:00', null)).toBe(false)
  })
  it('follows the household timezone, not the server', () => {
    const t = new Date('2026-11-25T08:00:00Z')
    expect(reminderDue(t, 'America/New_York', '09:00', null)).toBe(false)
    expect(reminderDue(t, 'America/New_York', '03:00', null)).toBe(true)
    expect(reminderDue(t, 'Asia/Tokyo', '17:00', null)).toBe(true)
  })
  it('follows DST: 09:00 is 08:00Z in winter and 07:00Z in summer', () => {
    expect(reminderDue(new Date('2026-07-15T06:59:00Z'), rome, '09:00', null)).toBe(false)
    expect(reminderDue(new Date('2026-07-15T07:00:00Z'), rome, '09:00', null)).toBe(true)
    expect(reminderDue(new Date('2026-07-15T08:00:00Z'), rome, '09:00', null)).toBe(true)
  })
  it('on the spring-forward day a time inside the skipped hour still fires once the clock passes it', () => {
    expect(reminderDue(new Date('2026-03-29T00:59:00Z'), rome, '02:30', null)).toBe(false)
    expect(reminderDue(new Date('2026-03-29T01:00:00Z'), rome, '02:30', null)).toBe(true)
  })
  it('on the fall-back day the repeated hour fires only once', () => {
    expect(reminderDue(new Date('2026-10-25T00:30:00Z'), rome, '02:30', null)).toBe(true)
    expect(reminderDue(new Date('2026-10-25T01:30:00Z'), rome, '02:30', '2026-10-25')).toBe(false)
  })
  it('uses the local day, which can differ from the UTC day', () => {
    expect(localClock(new Date('2026-11-25T04:30:00Z'), 'America/New_York')).toEqual({ day: '2026-11-24', minutes: 23 * 60 + 30 })
  })
  it('fires a reminder after the last tick on the next midnight tick', () => {
    expect(reminderDue(new Date('2026-11-25T21:00:00Z'), rome, '23:50', null)).toBe(false)
    expect(reminderDue(new Date('2026-11-25T22:30:00Z'), rome, '23:50', null)).toBe(false)
    expect(reminderDue(new Date('2026-11-25T22:50:00Z'), rome, '23:50', null)).toBe(true)
    expect(reminderDue(new Date('2026-11-25T23:00:00Z'), rome, '23:50', null)).toBe(true)
    expect(reminderDue(new Date('2026-11-25T23:10:00Z'), rome, '23:50', null)).toBe(true)
    expect(reminderDue(new Date('2026-11-25T23:10:00Z'), rome, '23:50', '2026-11-26')).toBe(false)
    expect(reminderDue(new Date('2026-11-26T22:50:00Z'), rome, '23:50', '2026-11-26')).toBe(false)
    expect(reminderDue(new Date('2026-11-26T23:00:00Z'), rome, '23:50', '2026-11-26')).toBe(true)
  })
  it('does not repeat an earlier evening reminder on the next midnight tick', () => {
    expect(reminderDue(new Date('2026-11-25T21:00:00Z'), rome, '22:00', '2026-11-24')).toBe(true)
    expect(reminderDue(new Date('2026-11-25T23:00:00Z'), rome, '22:00', '2026-11-25')).toBe(false)
    expect(reminderDue(new Date('2026-11-25T22:30:00Z'), rome, '23:30', '2026-11-24')).toBe(true)
    expect(reminderDue(new Date('2026-11-25T23:00:00Z'), rome, '23:30', '2026-11-25')).toBe(false)
  })
  it('follows DST on the spring-forward and fall-back days, including a reminder just before midnight', () => {
    expect(reminderDue(new Date('2026-03-29T21:00:00Z'), rome, '23:50', null)).toBe(false)
    expect(reminderDue(new Date('2026-03-29T21:50:00Z'), rome, '23:50', null)).toBe(true)
    expect(reminderDue(new Date('2026-03-29T22:10:00Z'), rome, '23:50', null)).toBe(true)
    expect(reminderDue(new Date('2026-03-29T22:10:00Z'), rome, '23:50', '2026-03-30')).toBe(false)
    expect(reminderDue(new Date('2026-10-25T21:50:00Z'), rome, '23:50', null)).toBe(false)
    expect(reminderDue(new Date('2026-10-25T22:50:00Z'), rome, '23:50', null)).toBe(true)
    expect(reminderDue(new Date('2026-10-25T23:00:00Z'), rome, '23:50', null)).toBe(true)
    expect(reminderDue(new Date('2026-10-25T23:10:00Z'), rome, '23:50', null)).toBe(true)
    expect(reminderDue(new Date('2026-10-25T23:10:00Z'), rome, '23:50', '2026-10-26')).toBe(false)
  })
})
describe('expiry wording', () => {
  const today = '2026-11-25'
  it('labels days', () => {
    expect(whenLabel(today, '2026-11-25')).toBe('today')
    expect(whenLabel(today, '2026-11-26')).toBe('tomorrow')
    expect(whenLabel(today, '2026-11-27')).toBe('in 2 days')
    expect(whenLabel('2026-12-30', '2027-01-02')).toBe('in 3 days')
  })
  it('lists items soonest first', () => {
    expect(expiryPush([{ name: 'Milk', on: '2026-11-26' }, { name: 'Spinach', on: '2026-11-27' }], today)).toEqual({
      title: 'Spensa', body: 'Expiring: Milk tomorrow, Spinach in 2 days', kind: 'expiry', url: '/pantry',
    })
  })
  it('caps the list', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f'].map((name) => ({ name, on: '2026-11-25' }))
    expect(expiryPush(items, today)?.body).toBe('Expiring: a today, b today, c today, d today and 2 more')
  })
  it('sends nothing when nothing expires', () => {
    expect(expiryPush([], today)).toBeNull()
  })
})
describe('expiringForReminder', () => {
  const batch = (id: string, ingredientId: string, qty: number, expiresOn: string | null) => ({
    id, ingredientId, qty, addedOn: '2026-11-20', addedAt: '2026-11-20T09:00:00Z', recordedAt: '2026-11-20T09:00:00Z', expiresOn,
  })
  const events: PantryEvents = {
    batches: [
      batch('milk1', 'milk', 1000, '2026-11-26'),
      batch('milk2', 'milk', 1000, '2026-12-10'),
      batch('spin', 'spinach', 200, '2026-11-27'),
      batch('eaten', 'yogurt', 100, '2026-11-26'),
      batch('old', 'cheese', 100, '2026-11-24'),
      batch('far', 'rice', 100, '2026-12-25'),
      batch('none', 'salt', 100, null),
    ],
    meals: [{ id: 'm', date: '2026-11-22', portions: 1, lines: [{ ingredientId: 'yogurt', qtyPerPortion: 100 }] }],
    adjustments: [],
    snapshot: null,
  }
  const names = new Map([['milk', 'Milk'], ['spinach', 'Spinach'], ['yogurt', 'Yogurt'], ['cheese', 'Cheese'], ['rice', 'Rice'], ['salt', 'Salt']])
  it('uses the replay, so remaining stock decides, and skips expired and far-off batches', () => {
    const { remaining } = replayOf(events)
    expect(expiringForReminder(events, remaining, names, '2026-11-25', 2)).toEqual([
      { name: 'Milk', on: '2026-11-26' },
      { name: 'Spinach', on: '2026-11-27' },
    ])
  })
})
import { replay } from '../domain/replay.ts'
const replayOf = (e: PantryEvents) => replay(e, '2026-11-25')
describe('isGone', () => {
  it('treats 404 and 410 as a dead subscription only', () => {
    expect([404, 410].every(isGone)).toBe(true)
    expect([200, 201, 400, 401, 403, 413, 429, 500, 503].some(isGone)).toBe(false)
  })
})