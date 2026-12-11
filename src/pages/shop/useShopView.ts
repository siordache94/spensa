import { useMemo } from 'react'
import type { Day, StockIngredient, Need, PantryEvents } from '../../domain/replay.ts'
import { shoppingList } from '../../domain/replay.ts'
import { buildShoppingView, type ShoppingView, type ViewIngredient } from '../../domain/shoppingView.ts'
import type { ShoppingItemRow } from '../../lib/api/port.ts'
import { selectedMealIds, tripRange } from '../../lib/trip.ts'
type TripMeal = { id: string; date: Day; skip_shopping: boolean }
type ShopViewInput = {
  today: Day | null | undefined
  horizon: number
  meals: readonly TripMeal[] | undefined
  events: PantryEvents | undefined
  domainIngredients: StockIngredient[] | undefined
  ingredients: ViewIngredient[] | undefined
  items: readonly ShoppingItemRow[] | undefined
  batchAuthors: Record<string, string | null> | undefined
  me: string | null
  acked: readonly string[]
  tasted: readonly string[]
}
type ShopView = {
  range: { from: Day; to: Day } | null
  tripMeals: Day[]
  view: ShoppingView
  alsoBought: Set<string>
}
export function useShopView({
  today,
  horizon,
  meals,
  events,
  domainIngredients,
  ingredients,
  items,
  batchAuthors,
  me,
  acked,
  tasted,
}: ShopViewInput): ShopView {
  const range = useMemo(() => (today ? tripRange(today, horizon) : null), [today, horizon])
  const mealIds = useMemo(
    () => (range ? selectedMealIds((meals ?? []) as TripMeal[], range.from, range.to) : new Set<string>()),
    [meals, range],
  )
  const tripMeals = useMemo(
    () => (meals ?? []).filter((m) => mealIds.has(m.id)).map((m) => m.date).sort(),
    [meals, mealIds],
  )
  const needs = useMemo<Need[]>(
    () => (events && domainIngredients && range ? shoppingList(events, domainIngredients, range.from, range.to, mealIds) : []),
    [events, domainIngredients, range, mealIds],
  )
  const stapleIds = useMemo(
    () => new Set(events && domainIngredients && range ? shoppingList(events, domainIngredients, range.from, range.to, new Set()).map((n) => n.ingredientId) : []),
    [events, domainIngredients, range],
  )
  const view = useMemo(
    () => buildShoppingView({
      needs,
      stapleIds,
      ingredients: ingredients ?? [],
      items: (items ?? []) as ShoppingItemRow[],
      batches: events?.batches ?? [],
      authors: batchAuthors ?? {},
      today: today ?? '',
      me,
      acked,
      tasted,
    }),
    [needs, stapleIds, ingredients, items, events, batchAuthors, today, me, acked, tasted],
  )
  const alsoBought = useMemo(() => {
    const mine: string[] = []
    const partner = (id: string) => !!batchAuthors?.[id] && batchAuthors[id] !== me
    for (const row of view.cart) {
      if (row.untick.kind !== 'unbuy' || !me) continue
      if (batchAuthors?.[row.id] !== me) continue
      if (view.cart.some((other) => other.id !== row.id && other.name === row.name && other.untick.kind === 'unbuy' && partner(other.id))) {
        mine.push(row.id)
      }
    }
    return new Set(mine)
  }, [view.cart, batchAuthors, me])
  return { range, tripMeals, view, alsoBought }
}