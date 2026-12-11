import type { PantryEvents, RecipeLine } from './replay.ts'
export type FinishAnswer = { meal_id: string; answer: 'planned' | 'not_cooked' }
export function finishAnswers(mealIds: readonly string[], notCooked: ReadonlySet<string>): FinishAnswer[] {
  return mealIds.map((id) => ({ meal_id: id, answer: notCooked.has(id) ? 'not_cooked' : 'planned' }))
}
export function markNotCooked(ev: PantryEvents, mealIds: ReadonlySet<string>): PantryEvents {
  return { ...ev, meals: ev.meals.map((m) => (mealIds.has(m.id) ? { ...m, notCooked: true } : m)) }
}
export function recipeLines(rows: { ingredient_id: string; qty_per_portion: number | string | null }[]): RecipeLine[] {
  return rows.map((l) => ({ ingredientId: l.ingredient_id, qtyPerPortion: l.qty_per_portion === null ? null : Number(l.qty_per_portion) }))
}