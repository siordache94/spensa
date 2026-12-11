import { addDays, type Day } from '../domain/replay.ts'
import { localDay } from '../domain/pantryRows.ts'
import type { PushPayload } from './notify.ts'
const CHECKIN_DELAY_MINUTES = 30
const CHECKIN_ANSWERS = ['planned', 'changed', 'not_cooked', 'dismissed'] as const
export type CheckinAnswer = (typeof CHECKIN_ANSWERS)[number]
export type SlotEndTimes = Record<string, string>
const DEFAULT_SLOT_END: Record<string, string> = { breakfast: '10:00', lunch: '14:00', dinner: '21:30', snack: '17:00' }
const FALLBACK_SLOT_END = '21:30'
export const isEndTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
export function slotEnd(slot: string, set: SlotEndTimes | null | undefined): string {
  const key = slot.trim().toLowerCase()
  const own = set && Object.entries(set).find(([k]) => k.trim().toLowerCase() === key)?.[1]
  return own && isEndTime(own) ? own : DEFAULT_SLOT_END[key] ?? FALLBACK_SLOT_END
}
function offsetMs(at: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(at))
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) - Math.floor(at / 1000) * 1000
}
export function zonedInstant(day: Day, time: string, timeZone: string): Date {
  const [y, mo, d] = day.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  const guess = Date.UTC(y, mo - 1, d, h, mi)
  const DAY = 86_400_000
  const before = offsetMs(guess - DAY, timeZone)
  const after = offsetMs(guess + DAY, timeZone)
  const candidates = [guess - before, guess - after].filter((t) => offsetMs(t, timeZone) === guess - t)
  if (candidates.length === 0) return new Date(guess - before)
  return new Date(Math.min(...candidates))
}
export function checkinDueAt(day: Day, slot: string, set: SlotEndTimes | null | undefined, timeZone: string): Date {
  return new Date(zonedInstant(day, slotEnd(slot, set), timeZone).getTime() + CHECKIN_DELAY_MINUTES * 60_000)
}
export type CheckinMeal = {
  id: string
  date: Day
  slot: string
  cookId: string | null
  createdAt: string
  recipeName: string | null
}
export function dueCheckins(a: {
  now: Date
  timeZone: string
  meals: CheckinMeal[]
  endTimes: SlotEndTimes | null | undefined
  shortMealIds: ReadonlySet<string>
  existing: ReadonlySet<string>
}): CheckinMeal[] {
  const today = localDay(a.now, a.timeZone)
  const yesterday = addDays(today, -1)
  return a.meals.filter((m) => {
    if ((m.date !== today && m.date !== yesterday) || !a.shortMealIds.has(m.id) || a.existing.has(m.id)) return false
    const due = checkinDueAt(m.date, m.slot, a.endTimes, a.timeZone)
    return a.now >= due && Date.parse(m.createdAt) <= due.getTime()
  })
}
export function checkinRecipients(cookId: string | null, memberIds: string[]): string[] {
  return cookId && memberIds.includes(cookId) ? [cookId] : memberIds
}
export function checkinUrl(mealId: string, answer?: CheckinAnswer): string {
  const q = new URLSearchParams({ meal: mealId })
  if (answer) q.set('checkin', answer)
  return `/?${q.toString()}`
}
export function parseCheckinParams(search: string): { mealId: string; answer: CheckinAnswer | null } | null {
  const q = new URLSearchParams(search)
  const mealId = q.get('meal')
  if (!mealId) return null
  const a = q.get('checkin')
  return { mealId, answer: (CHECKIN_ANSWERS as readonly string[]).includes(a ?? '') ? (a as CheckinAnswer) : null }
}
export const slotLabel = (slot: string) => slot.charAt(0).toUpperCase() + slot.slice(1)
export const checkinTopic = (mealId: string) => mealId.replace(/-/g, '').slice(0, 32)
export function checkinPush(m: { id: string; slot: string; recipeName: string | null }, unread: number): PushPayload {
  return {
    title: 'Spensa',
    body: `${slotLabel(m.slot)}: ${m.recipeName?.trim() || 'Meal'}. Cooked as planned?`,
    kind: 'checkin',
    url: checkinUrl(m.id),
    silent: true,
    actions: [{ action: 'planned', title: 'Cooked as planned' }, { action: 'changed', title: 'Changed it' }],
    tag: `checkin-${m.id}`,
    topic: checkinTopic(m.id),
    mealId: m.id,
    unread,
  }
}