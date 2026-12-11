import type { MealAmount, RecipeLine } from './replay.ts'
export function seedMealLines(recipeLines: RecipeLine[], portions: number): MealAmount[] {
  return recipeLines.map((l) => ({ ingredientId: l.ingredientId, qty: l.qtyPerPortion === null ? null : l.qtyPerPortion * portions }))
}
export function mealLinesPayload(lines: MealAmount[]): { ingredient_id: string; qty_total: number | null }[] {
  const seen = new Set<string>()
  return lines.map((l) => {
    if (seen.has(l.ingredientId)) throw new Error('An ingredient can appear only once.')
    seen.add(l.ingredientId)
    if (l.qty !== null && !(l.qty > 0)) throw new Error('Amounts must be more than zero.')
    return { ingredient_id: l.ingredientId, qty_total: l.qty }
  })
}
type RecipeLineDraft = {
  ingredientId: string | null
  qty: number | null
  toTaste: boolean
}
export function recipeLinesPayload(
  lines: RecipeLineDraft[],
  serves: number,
  mode: 'create' | 'edit',
): { ingredient_id: string; qty_per_portion: number | null }[] {
  if (mode === 'create' && !(serves > 0)) throw new Error('Serves must be more than zero.')
  const seen = new Set<string>()
  return lines.map((line) => {
    if (line.ingredientId === null) throw new Error('Choose an ingredient for every line.')
    if (seen.has(line.ingredientId)) throw new Error('An ingredient can appear only once.')
    seen.add(line.ingredientId)
    if (line.toTaste) return { ingredient_id: line.ingredientId, qty_per_portion: null }
    if (line.qty === null || !(line.qty > 0)) throw new Error('Amounts must be more than zero.')
    return { ingredient_id: line.ingredientId, qty_per_portion: mode === 'create' ? line.qty / serves : line.qty }
  })
}