import { addDays, replay } from '../domain/replay.ts'
import type { usePantry } from '../lib/api/pantry.ts'
type PantryData = ReturnType<typeof usePantry>
type Marker = { kind: 'expiring'; text: string }
export function planMarkers({ events, ingredients, household, today, end }: {
  events: PantryData['events']; ingredients: PantryData['ingredients']; household: PantryData['household']; today: PantryData['today']; end: string | undefined
}): Map<string, Marker[]> {
const markers = new Map<string, Marker[]>()
if (events && ingredients && household && today && end) {
  const name = (id: string) => ingredients.find((i) => i.id === id)
  const add = (mealId: string, m: Marker) => markers.set(mealId, [...(markers.get(mealId) ?? []), m])
  if (end > today) {
    const limit = addDays(today, household.expiring_days)
    const expiry = new Map(events.batches.map((b) => [b.id, b]))
    const seen = new Set<string>()
    for (const c of replay(events, end).consumed) {
      const b = expiry.get(c.batchId)
      const key = `${c.mealId}:${b?.ingredientId}`
      if (!b?.expiresOn || b.expiresOn > limit || seen.has(key)) continue
      seen.add(key)
      add(c.mealId, { kind: 'expiring', text: `Uses expiring ${name(b.ingredientId)?.name ?? ''}` })
    }
  }
}
  return markers
}