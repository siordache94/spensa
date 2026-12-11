import { useMemo } from 'react'
import { round3 } from '../../lib/format.ts'
import { byExpiry, type Day } from '../../domain/replay.ts'
import { usePantryState } from '../../lib/api/pantry.ts'
import { droppedEditCount, type DroppedEdit, type PantryDraft } from '../../lib/pantryDraft.ts'
import type { Base, Draft, Ingredient, Line } from './types.ts'
const EPS = 1e-9
type Facts = Pick<ReturnType<typeof usePantryState>, 'events' | 'ingredients' | 'remaining' | 'stockByIngredient' | 'version'>
type PantryView = {
  base: Base | null
  view: Draft | null
  dirty: boolean
  byId: Map<string, Ingredient>
  toTaste: Ingredient[]
}
export function usePantryView({ events, ingredients, day, remaining, stockByIngredient, version, draft }: Facts & {
  day: Day | undefined
  draft: PantryDraft | null
}): PantryView {
  const base = useMemo<Base | null>(() => {
    if (!events || !day || !remaining || !stockByIngredient) return null
    const lines: Line[] = []
    const shown: string[] = []
    for (const i of [...(ingredients ?? [])].sort((a, b) => a.name.localeCompare(b.name))) {
      if (i.unit === 'to_taste' || (stockByIngredient.get(i.id) ?? 0) <= 0) continue
      shown.push(i.id)
      events.batches
        .filter((b) => b.ingredientId === i.id && (remaining.get(b.id) ?? 0) > EPS)
        .sort(byExpiry)
        .forEach((b) => lines.push({ key: b.id, batchId: b.id, ingredientId: i.id, qty: round3(remaining.get(b.id) ?? 0), expiry: b.expiresOn }))
    }
    return { lines, shown }
  }, [events, ingredients, day, remaining, stockByIngredient])
  const byId = useMemo(() => new Map((ingredients ?? []).map((i) => [i.id, i])), [ingredients])
  const toTaste = useMemo(() => (ingredients ?? []).filter((i) => i.unit === 'to_taste').sort((a, b) => a.name.localeCompare(b.name)), [ingredients])
  const view: Draft | null = draft ?? (base && { ...base, origin: base.lines, version, onHand: {} })
  return { base, view, dirty: draft !== null, byId, toTaste }
}
type PantryRows = {
  catalogEmpty: boolean
  addable: { value: string; label: string }[]
  visible: string[]
  droppedCount: number
  originByKey: Map<string, Line>
}
export function pantryRows({ ingredients, view, byId, search, rebased }: {
  ingredients: Ingredient[]
  view: Draft
  byId: Map<string, Ingredient>
  search: string
  rebased: readonly DroppedEdit[] | null
}): PantryRows {
  const needle = search.trim().toLowerCase()
  const catalogEmpty = ingredients.length === 0
  const addable = ingredients
    .filter((i) => i.unit !== 'to_taste' && !view.shown.includes(i.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((i) => ({ value: i.id, label: i.name }))
  const visible = view.shown.filter((id) => byId.get(id)?.name.toLowerCase().includes(needle))
  const droppedCount = rebased ? droppedEditCount(rebased) : 0
  const originByKey = new Map(view.origin.map((l) => [l.key, l]))
  return { catalogEmpty, addable, visible, droppedCount, originByKey }
}