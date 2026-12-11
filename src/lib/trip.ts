import { addDays, type Day } from '../domain/replay.ts'
import { readJson, writeJson } from './storage.ts'
const ACK_KEY = 'spensa.shop.acked'
export function loadAcked(): string[] {
  const raw = readJson<unknown[]>(ACK_KEY, Array.isArray, [])
  return raw.filter((x): x is string => typeof x === 'string')
}
export function saveAcked(ids: string[]) {
  writeJson(ACK_KEY, ids.slice(-200))
}
export function tripRange(today: Day, horizonDays: number): { from: Day; to: Day } {
  return { from: today, to: addDays(today, horizonDays - 1) }
}
export function selectedMealIds(meals: { id: string; date: Day; skip_shopping: boolean }[], from: Day, to: Day): Set<string> {
  return new Set(meals.filter((m) => m.date >= from && m.date <= to && !m.skip_shopping).map((m) => m.id))
}
export function diffToBuy(prev: Iterable<string>, next: Iterable<string>, resolved: ReadonlySet<string> = new Set()) {
  const before = new Set(prev)
  const after = new Set(next)
  return {
    added: [...after].filter((k) => !before.has(k)),
    removed: [...before].filter((k) => !after.has(k) && !resolved.has(k)),
  }
}
export function changeMessage(who: string, diff: { added: unknown[]; removed: unknown[] }): string | null {
  const parts = [diff.added.length && `${diff.added.length} added`, diff.removed.length && `${diff.removed.length} removed`].filter(Boolean)
  return parts.length ? `${who} changed the list: ${parts.join(', ')}` : null
}
export function relativeTime(iso: string, now: number): string {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000)
  if (s < 45) return 'just now'
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min`
  return `${Math.round(s / 3600)} h`
}