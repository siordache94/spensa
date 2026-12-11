import type { Day } from '../../domain/replay.ts'
import type { BuyDraft } from '../../domain/shoppingView.ts'
export type ShopBuy = BuyDraft
export type ShopMeal = { id: string; date: Day; slot: string; portions: number; position: number; skip_shopping: boolean; recipes: { name: string } | null }