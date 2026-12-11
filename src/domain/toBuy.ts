import { shoppingList, type Day, type StockIngredient, type PantryEvents } from './replay.ts'
export const needKey = (ingredientId: string) => `need-${ingredientId}`
export const itemKey = (itemId: string) => `item-${itemId}`
export type ShoppingItem = {
  id: string
  ingredientId: string | null
  checked: boolean
  boughtBatchId: string | null
}
type Input = {
  events: PantryEvents
  ingredients: StockIngredient[]
  items: ShoppingItem[]
  from: Day
  to: Day
  mealIds: ReadonlySet<string>
  today: Day
}
export function toBuyKeys({ events, ingredients, items, from, to, mealIds }: Input): string[] {
  const known = new Set(ingredients.map((i) => i.id))
  const keys = shoppingList(events, ingredients, from, to, mealIds).filter((n) => known.has(n.ingredientId)).map((n) => needKey(n.ingredientId))
  for (const it of items) {
    if (it.boughtBatchId) continue
    if (it.ingredientId ? known.has(it.ingredientId) : !it.checked) keys.push(itemKey(it.id))
  }
  return keys
}
export function resolvedKeys({ events, ingredients, items, today }: Pick<Input, 'events' | 'ingredients' | 'items' | 'today'>): Set<string> {
  return new Set([
    ...events.batches.filter((b) => b.addedOn === today).map((b) => needKey(b.ingredientId)),
    ...ingredients.filter((i) => i.onHand).map((i) => needKey(i.id)),
    ...items.filter((i) => i.checked || i.boughtBatchId).map((i) => itemKey(i.id)),
  ])
}