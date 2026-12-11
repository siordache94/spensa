import { useMemo } from 'react'
import { useQuery, type QueryClient } from '@tanstack/react-query'
import { buildEvents, buildIngredients, localDay } from '../../domain/pantryRows.ts'
import type { PantryEdits } from '../../domain/pantryEdits.ts'
import { expiringSoon, replay, stockByIngredient as stockOf, type Day } from '../../domain/replay.ts'
import { defineCommand, invalidateKeys } from './command.ts'
import { useApi } from './context.tsx'
import { keys } from './keys.ts'
import type { DataPort } from './port.ts'
export { localDay }
const today = (timeZone: string): Day => localDay(new Date(), timeZone)
export const refreshPantry = (qc: QueryClient) => invalidateKeys(qc, [keys.household.settings(), keys.pantry.all()])
export async function fetchPantry(api: DataPort, tz: string, slots: string[] | undefined) {
  const rows = await api.pantry.rows()
  const events = buildEvents({ batches: rows.batches, meals: rows.meals, adjustments: rows.adjustments, snapshot: rows.snapshot, slots }, tz)
  const domainIngredients = buildIngredients(rows.ingredients)
  const batchAuthors: Record<string, string | null> = Object.fromEntries(rows.batches.map((b) => [b.id, b.created_by]))
  return { events, domainIngredients, ingredients: rows.ingredients, meals: rows.meals, batchAuthors, version: rows.version }
}
export function usePantry() {
  const api = useApi()
  const settings = useQuery({ queryKey: keys.household.settings(), queryFn: () => api.household.settings() })
  const tz = settings.data?.timezone
  const pantry = useQuery({ queryKey: keys.pantry.all(), queryFn: () => fetchPantry(api, tz!, settings.data?.slots), enabled: !!tz })
  return {
    ...pantry,
    isPending: settings.isPending || pantry.isPending,
    error: settings.error ?? pantry.error,
    household: settings.data,
    today: tz ? today(tz) : undefined,
    events: pantry.data?.events,
    ingredients: pantry.data?.ingredients,
    domainIngredients: pantry.data?.domainIngredients,
    meals: pantry.data?.meals,
    batchAuthors: pantry.data?.batchAuthors,
    version: pantry.data?.version,
  }
}
export function usePantryState() {
  const pantry = usePantry()
  const { events, household, today } = pantry
  const replayed = useMemo(() => (events && today ? replay(events, today) : undefined), [events, today])
  const remaining = replayed?.remaining
  const stockByIngredient = useMemo(() => (events && remaining ? stockOf(events, remaining) : undefined), [events, remaining])
  const expiring = useMemo(
    () => (events && remaining && today && household ? expiringSoon(events, remaining, today, household.expiring_days) : undefined),
    [events, remaining, today, household],
  )
  return { ...pantry, remaining, shortfalls: replayed?.shortfalls, consumed: replayed?.consumed, stockByIngredient, expiring }
}
export const savePantryEdits = defineCommand<PantryEdits>({
  name: 'pantry.saveEdits',
  run: (api, edits) => api.pantry.saveEdits(edits),
  invalidates: () => [keys.pantry.all()],
})