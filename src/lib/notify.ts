import { addDays, expiringSoon, type Day, type PantryEvents } from '../domain/replay.ts'
import { localDay } from '../domain/pantryRows.ts'
import { changeMessage, diffToBuy } from './trip.ts'
export const LIST_WINDOW_SECONDS = 30
const REMINDER_GRACE_MINUTES = 180
const REMINDER_TICK_MINUTES = 15
type PushAction = { action: string; title: string }
export type PushPayload = {
  title: string
  body: string
  kind: 'list' | 'expiry' | 'test' | 'checkin'
  url: string
  silent?: boolean
  actions?: PushAction[]
  tag?: string
  topic?: string
  mealId?: string
  unread?: number
  answer?: { url: string; token: string }
}
export function listChangePush(who: string, before: string[], after: string[], resolved: ReadonlySet<string>): PushPayload | null {
  const body = changeMessage(who, diffToBuy(before, after, resolved))
  return body ? { title: 'Spensa', body, kind: 'list', url: '/shop' } : null
}
export function listRecipients(members: string[], authors: string[]): string[] {
  const writers = new Set(authors)
  if (writers.size !== 1) return []
  return members.filter((m) => !writers.has(m))
}
const minutesOfDay = (t: string): number => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
export function localClock(now: Date, timeZone: string): { day: Day; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now)
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0)
  return { day: localDay(now, timeZone), minutes: get('hour') * 60 + get('minute') }
}
export function reminderDue(now: Date, timeZone: string, time: string | null, checkedOn: Day | null, graceMinutes = REMINDER_GRACE_MINUTES): boolean {
  if (!time) return false
  const { day, minutes } = localClock(now, timeZone)
  if (checkedOn === day) return false
  const at = minutesOfDay(time)
  if (minutes >= at && minutes < at + graceMinutes) return true
  const dayMinutes = 24 * 60
  return at + REMINDER_TICK_MINUTES > dayMinutes && minutes + dayMinutes < at + graceMinutes
}
export const whenLabel = (today: Day, on: Day): string => {
  if (on <= today) return 'today'
  if (on === addDays(today, 1)) return 'tomorrow'
  return `in ${Math.round((Date.parse(on) - Date.parse(today)) / 86_400_000)} days`
}
type ExpiringItem = { name: string; on: Day }
export function expiringForReminder(events: PantryEvents, remaining: Map<string, number>, names: Map<string, string>, today: Day, days: number): ExpiringItem[] {
  const seen = new Set<string>()
  const out: ExpiringItem[] = []
  for (const b of expiringSoon(events, remaining, today, days)) {
    const name = names.get(b.ingredientId)
    if (!name || !b.expiresOn || b.expiresOn < today || seen.has(b.ingredientId)) continue
    seen.add(b.ingredientId)
    out.push({ name, on: b.expiresOn })
  }
  return out.sort((a, b) => a.on.localeCompare(b.on) || a.name.localeCompare(b.name))
}
export function expiryPush(items: ExpiringItem[], today: Day, maxShown = 4): PushPayload | null {
  if (items.length === 0) return null
  const shown = items.slice(0, maxShown).map((i) => `${i.name} ${whenLabel(today, i.on)}`)
  const more = items.length - shown.length
  return { title: 'Spensa', body: `Expiring: ${shown.join(', ')}${more > 0 ? ` and ${more} more` : ''}`, kind: 'expiry', url: '/pantry' }
}
export const isGone = (status: number) => status === 404 || status === 410