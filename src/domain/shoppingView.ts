import type { Tables } from '../lib/database.types.ts'
import type { Buy, ShoppingItemRow } from '../lib/api/port.ts'
import { round1, round3 } from '../lib/format.ts'
import { toBuy } from '../lib/shopList.ts'
import { finishAnswers, markNotCooked, type FinishAnswer } from './checkinAnswers.ts'
import { itemKey, needKey } from './toBuy.ts'
import { addDays, replay, type Batch, type Day, type Need, type PantryEvents } from './replay.ts'
export function snapshotPlan({ events, today, remaining, unreadMealIds, notCooked }: {
  events: PantryEvents
  today: Day
  remaining: ReadonlyMap<string, number>
  unreadMealIds: readonly string[]
  notCooked: ReadonlySet<string>
}): { answers: FinishAnswer[]; batches: { batch_id: string; qty: number }[] } {
  const answers = finishAnswers(unreadMealIds, notCooked)
  const skipped = new Set(answers.filter((a) => a.answer === 'not_cooked').map((a) => a.meal_id))
  const left = skipped.size === 0 ? remaining : replay(markNotCooked(events, skipped), today).remaining
  const batches = [...left].filter(([, qty]) => qty > 0).map(([batch_id, qty]) => ({ batch_id, qty: round3(qty) }))
  return { answers, batches }
}
const STORE_WALK = ['produce', 'dairy', 'meat', 'fish', 'dry goods', 'frozen']
export type Tick =
  | { kind: 'buy'; buy: BuyDraft }
  | { kind: 'toTaste'; ingredientId: string }
  | { kind: 'checkText'; itemId: string }
export type Untick = { kind: 'unbuy'; batchId: string } | { kind: 'unOnHand'; ingredientId: string } | { kind: 'uncheck'; itemId: string }
export type BuyDraft = Omit<Buy, 'batchId' | 'addedAt'>
export type Entry = {
  key: string
  name: string
  category: string | null
  note?: string
  figure?: string
  unit?: string
  free?: string
  pack?: string
  buy?: BuyDraft
  tick: Tick
}
export type CartRow = {
  key: string
  id: string
  name: string
  figure?: string
  unit?: string
  free?: string
  held: boolean
  at?: string
  untick: Untick
}
export type ShoppingView = {
  groups: [string | null, Entry[]][]
  entries: Entry[]
  cart: CartRow[]
  partnerLast: { name: string; addedAt: string } | undefined
  checkedTextCount: number
}
export type ViewIngredient = Pick<Tables<'ingredients'>, 'id' | 'name' | 'unit' | 'category' | 'pack_size' | 'shelf_life_days' | 'on_hand'>
export type ShoppingViewInput = {
  needs: Need[]
  stapleIds: ReadonlySet<string>
  ingredients: ViewIngredient[]
  items: ShoppingItemRow[]
  batches: Batch[]
  authors: Record<string, string | null>
  today: Day
  me: string | null
  acked: readonly string[]
  tasted: readonly string[]
}
export const packLabel = (packs: number | null) => (packs ? `≈ ${packs} ${packs === 1 ? 'pack' : 'packs'}` : undefined)
export function groupByAisle(entries: Entry[]): [string | null, Entry[]][] {
  const byCategory = new Map<string | null, Entry[]>()
  const label = new Map<string, string>()
  for (const e of entries) {
    const category = e.category?.trim() ?? ''
    const key = category === '' || category.toLowerCase() === 'other' ? null : category.toLowerCase()
    if (key !== null && !label.has(key)) label.set(key, category)
    byCategory.set(key, [...(byCategory.get(key) ?? []), e])
  }
  const walk = (c: string) => STORE_WALK.indexOf(c)
  const known = (c: string) => (walk(c) === -1 ? STORE_WALK.length : walk(c))
  const named = [...byCategory.keys()]
    .filter((c): c is string => c !== null)
    .sort((a, b) => known(a) - known(b) || label.get(a)!.localeCompare(label.get(b)!))
    .map((key) => [label.get(key)!, byCategory.get(key)!] as [string, Entry[]])
  const other = byCategory.get(null)
  return [...named, ...(other ? [[null, other] as [null, Entry[]]] : [])]
}
type ViewCtx = { byId: Map<string, ViewIngredient>; stapleIds: ReadonlySet<string>; today: Day }
const expiryFor = (ctx: ViewCtx, shelfLifeDays: number | null) => (shelfLifeDays ? addDays(ctx.today, shelfLifeDays) : null)
function needEntry(ctx: ViewCtx, n: Need): Entry | undefined {
  const ing = ctx.byId.get(n.ingredientId)
  if (!ing) return undefined
  if (n.qty === null) {
    return { key: needKey(n.ingredientId), name: ing.name, category: ing.category, free: 'to taste', tick: { kind: 'toTaste', ingredientId: n.ingredientId } }
  }
  const buy: BuyDraft = { ingredientId: n.ingredientId, name: ing.name, unit: ing.unit, qty: round3(Math.max(n.qty, ing.pack_size ?? 0)), expiresOn: expiryFor(ctx, ing.shelf_life_days) }
  return {
    key: needKey(n.ingredientId), name: ing.name, category: ing.category,
    note: ctx.stapleIds.has(n.ingredientId) ? 'Staple, below min stock' : undefined,
    figure: `${round1(n.qty)}`, unit: ing.unit, pack: packLabel(n.packs), buy, tick: { kind: 'buy', buy },
  }
}
function itemEntry(ctx: ViewCtx, item: ShoppingItemRow): Entry | undefined {
  if (!item.ingredient_id) {
    return item.checked ? undefined : { key: itemKey(item.id), name: item.text ?? '', category: null, tick: { kind: 'checkText', itemId: item.id } }
  }
  const ing = ctx.byId.get(item.ingredient_id)
  if (!ing || !item.ingredients) return undefined
  const buy: BuyDraft = {
    ingredientId: item.ingredient_id, name: item.ingredients.name, unit: item.ingredients.unit,
    qty: round3(item.qty ?? ing.pack_size ?? 1), expiresOn: expiryFor(ctx, ing.shelf_life_days), shoppingItemId: item.id,
  }
  return {
    key: itemKey(item.id), name: item.ingredients.name, category: item.ingredients.category,
    figure: item.qty ? `${round1(item.qty)}` : undefined, unit: item.qty ? item.ingredients.unit : undefined,
    buy, tick: { kind: 'buy', buy },
  }
}
type CartCtx = ViewCtx & { authors: Record<string, string | null>; me: string | null; acked: readonly string[] }
const batchCartRow = (ctx: CartCtx, b: Batch): CartRow => {
  const ing = ctx.byId.get(b.ingredientId)!
  const partner = !!ctx.me && !!ctx.authors[b.id] && ctx.authors[b.id] !== ctx.me
  return { key: `batch-${b.id}`, id: b.id, name: ing.name, figure: `${round1(b.qty)}`, unit: ing.unit, held: partner && !ctx.acked.includes(b.id), at: partner ? b.addedAt : undefined, untick: { kind: 'unbuy', batchId: b.id } }
}
const buildCart = (ctx: CartCtx, todaysBatches: Batch[], tasted: readonly string[], checkedTexts: ShoppingItemRow[]): CartRow[] => [
  ...todaysBatches.map((b) => batchCartRow(ctx, b)),
  ...tasted.filter((id) => ctx.byId.get(id)?.on_hand).map((id): CartRow => ({ key: `taste-${id}`, id, name: ctx.byId.get(id)!.name, free: 'to taste', held: false, untick: { kind: 'unOnHand', ingredientId: id } })),
  ...checkedTexts.map((i): CartRow => ({ key: `text-${i.id}`, id: i.id, name: i.text ?? '', held: false, untick: { kind: 'uncheck', itemId: i.id } })),
]
export function buildShoppingView(input: ShoppingViewInput): ShoppingView {
  const { needs, stapleIds, ingredients, items, batches, authors, today, me, acked, tasted } = input
  const ctx: CartCtx = { byId: new Map(ingredients.map((i) => [i.id, i])), stapleIds, today, authors, me, acked }
  const entries: Entry[] = []
  for (const n of needs) { const e = needEntry(ctx, n); if (e) entries.push(e) }
  for (const item of toBuy(items)) { const e = itemEntry(ctx, item); if (e) entries.push(e) }
  entries.sort((a, b) => a.name.localeCompare(b.name))
  const checkedTexts = items.filter((i) => !i.ingredient_id && i.checked)
  const todaysBatches = batches
    .filter((b) => b.addedOn === today && ctx.byId.has(b.ingredientId))
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
  const byPartner = (id: string) => !!me && !!authors[id] && authors[id] !== me
  const cart = buildCart(ctx, todaysBatches, tasted, checkedTexts)
  const lastPartner = todaysBatches.find((b) => byPartner(b.id))
  return {
    groups: groupByAisle(entries),
    entries,
    cart,
    partnerLast: lastPartner ? { name: ctx.byId.get(lastPartner.ingredientId)!.name, addedAt: lastPartner.addedAt } : undefined,
    checkedTextCount: checkedTexts.length,
  }
}