import type { Tables } from '../database.types.ts'
import type { FinishAnswer } from '../../domain/checkinAnswers.ts'
import type { PantryEdits } from '../../domain/pantryEdits.ts'
import { mealLinesPayload } from '../../domain/mealLines.ts'
import type { MealAmount } from '../../domain/replay.ts'
import type { CheckinAnswer } from '../checkin.ts'
import {
  ApiError, PANTRY_CHANGED_MESSAGE, VERSION_CONFLICT, type AuthSession, type DataPort, type HouseholdRow, type HouseholdSettings, type Member, type PantryMealRow, type PantrySnapshotRow,
  type PushPrefsRow, type PushTestResult, type Recipe, type SnapshotBatch, type UnreadCheckinRow,
} from './port.ts'
type FakeState = {
  userId: string | null
  household: HouseholdSettings
  householdRow: HouseholdRow | null
  members: Member[]
  prefs: PushPrefsRow | null
  pushEndpoints: string[]
  pushTest: PushTestResult
  ingredients: Tables<'ingredients'>[]
  recipeLines: { ingredientId: string; recipeName: string }[]
  batches: Tables<'batches'>[]
  meals: PantryMealRow[]
  adjustments: Tables<'adjustments'>[]
  snapshot: PantrySnapshotRow | undefined
  shoppingItems: Tables<'shopping_items'>[]
  recipes: Recipe[]
  unreadCheckins: UnreadCheckinRow[]
  deletedUnreadCheckins: UnreadCheckinRow[]
  savedEdits: PantryEdits[]
  finishedShopping: { onDate: string; batches: SnapshotBatch[]; answers: FinishAnswer[]; expectedAt: string | null }[]
  signUpNeedsConfirmation: boolean
  signUpEmails: string[]
  resendEmails: string[]
  resetRequests: { email: string; redirectTo: string }[]
  password: string
  recoveryPending: boolean
  version: string | undefined
}
type FakeApi = DataPort & {
  state: FakeState
  calls: string[]
  emitHouseholdEvent(by: string | null): void
  emitSessionChange(signedIn: boolean): void
  emitPasswordRecovery(): void
  failNext(call: string, error?: Error): void
}
const NOW = '2026-01-01T00:00:00Z'
let seq = 0
const id = () => `fake-${++seq}`
const ANSWERS: readonly CheckinAnswer[] = ['planned', 'changed', 'not_cooked', 'dismissed']
export const row = {
  ingredient: (o: Partial<Tables<'ingredients'>> = {}): Tables<'ingredients'> => ({
    archived: false, category: null, created_at: NOW, created_by: null, deleted_at: null, deleted_by: null, household_id: 'h1', id: id(),
    min_stock: null, name: 'pasta', on_hand: false, pack_size: null, shelf_life_days: null, unit: 'g', updated_at: null, updated_by: null, ...o,
  }),
  batch: (o: Partial<Tables<'batches'>> = {}): Tables<'batches'> => ({
    added_at: NOW, created_at: NOW, created_by: null, deleted_at: null, deleted_by: null, expires_on: null, household_id: 'h1', id: id(),
    ingredient_id: 'i1', qty: 0, recorded_at: NOW, shopping_item_id: null, updated_at: null, updated_by: null, ...o,
  }),
  shoppingItem: (o: Partial<Tables<'shopping_items'>> = {}): Tables<'shopping_items'> => ({
    bought_batch_id: null, checked: false, created_at: NOW, created_by: null, deleted_at: null, deleted_by: null, household_id: 'h1', id: id(),
    ingredient_id: null, qty: null, text: null, updated_at: null, updated_by: null, ...o,
  }),
  recipe: (o: Partial<Tables<'recipes'>> & { recipe_ingredients?: Recipe['recipe_ingredients'] } = {}): Recipe => ({
    created_at: NOW, created_by: null, deleted_at: null, deleted_by: null, household_id: 'h1', id: id(), instructions: '', name: 'soup',
    serves: 2, tags: [], updated_at: null, updated_by: null, recipe_ingredients: [], ...o,
  }),
  plannedMeal: (o: Partial<Tables<'planned_meals'>> = {}): PantryMealRow => ({
    cook_id: null, created_at: NOW, created_by: null, date: '2026-01-05', deleted_at: null, deleted_by: null, household_id: 'h1', id: id(),
    not_cooked: false, portions: 2, position: 0, recipe_id: null, skip_shopping: false, slot: 'dinner', updated_at: null, updated_by: null,
    planned_meal_lines: [], recipes: null, ...o,
  }),
  snapshot: (o: Partial<PantrySnapshotRow> = {}): PantrySnapshotRow => ({
    created_at: NOW, created_by: null, deleted_at: null, deleted_by: null, household_id: 'h1', id: id(), on_date: '2026-01-05',
    taken_at: NOW, updated_at: null, updated_by: null, snapshot_batches: [], ...o,
  }),
}
export function createFakeAdapter(seed: Partial<FakeState> = {}): FakeApi {
  const state: FakeState = {
    userId: 'u1',
    household: { id: 'h1', timezone: 'UTC', expiring_days: 3, horizon_days: 7, expiry_reminder_days: 2, slots: ['lunch', 'dinner'], slot_end_times: {} },
    householdRow: { id: 'h1', name: 'Casa', invite_code: 'INVITE1' },
    members: [], prefs: null, pushEndpoints: [], pushTest: { sent: 1, gone: 0, failed: 0 },
    ingredients: [], recipeLines: [], batches: [], meals: [], adjustments: [], snapshot: undefined, shoppingItems: [], recipes: [],
    unreadCheckins: [], deletedUnreadCheckins: [], savedEdits: [], finishedShopping: [], version: undefined,
    signUpNeedsConfirmation: false, signUpEmails: [], resendEmails: [], resetRequests: [], password: 'password1', recoveryPending: false,
    ...seed,
  }
  const calls: string[] = []
  const listeners = new Set<(by: string | null) => void>()
  const sessionListeners = new Set<(signedIn: boolean) => void>()
  const recoveryListeners = new Set<() => void>()
  const failures = new Map<string, Error>()
  const track = <K extends keyof DataPort>(
    group: K,
    methods: { [M in keyof DataPort[K]]: DataPort[K][M] extends (...a: infer A) => Promise<infer R> ? (...a: A) => R | Promise<R> : never },
  ): DataPort[K] =>
    Object.fromEntries(
      Object.entries(methods as Record<string, (...a: unknown[]) => unknown>).map(([name, fn]) => [
        name,
        async (...args: unknown[]) => {
          const call = `${group}.${name}`
          calls.push(call)
          const err = failures.get(call)
          if (err) { failures.delete(call); throw err }
          return fn(...args)
        },
      ]),
    ) as DataPort[K]
  const live = <T extends { deleted_at: string | null }>(rows: T[]) => rows.filter((r) => !r.deleted_at)
  const now = () => new Date().toISOString()
  const liveSnapshot = () => (state.snapshot && !state.snapshot.deleted_at ? state.snapshot : undefined)
  const visibleSnapshot = () => {
    const snapshot = liveSnapshot()
    return snapshot
      ? { ...snapshot, snapshot_batches: snapshot.snapshot_batches.filter((line) => live(state.batches).some((b) => b.id === line.batch_id)) }
      : undefined
  }
  const firstLivePurchase = (itemId: string, exclude?: string) =>
    live(state.batches).find((b) => b.shopping_item_id === itemId && b.id !== exclude)
  const answerCheckin = (mealId: string, answer: CheckinAnswer) => {
    if (!ANSWERS.includes(answer)) throw new ApiError(`unknown answer ${answer}`, '22023')
    if (answer === 'not_cooked') {
      const meal = state.meals.find((m) => m.id === mealId)
      if (meal) meal.not_cooked = true
    }
    const idx = state.unreadCheckins.findIndex((c) => c.planned_meals?.id === mealId)
    if (idx < 0) return false
    state.unreadCheckins.splice(idx, 1)
    return true
  }
  const syncRecipeLines = (recipe: Recipe, previousName = recipe.name) => {
    state.recipeLines = state.recipeLines.filter((l) => l.recipeName !== previousName)
    if (!recipe.deleted_at) {
      state.recipeLines.push(...recipe.recipe_ingredients.map((ri) => ({ ingredientId: ri.ingredient_id, recipeName: recipe.name })))
    }
  }
  const softDeleteBatch = (batch: Tables<'batches'>, stamp: string) => {
    if (batch.deleted_at) return
    batch.deleted_at = stamp
    for (const a of state.adjustments) if (a.batch_id === batch.id && !a.deleted_at) a.deleted_at = stamp
    for (const item of state.shoppingItems) {
      if (item.deleted_at || item.bought_batch_id !== batch.id) continue
      item.bought_batch_id = firstLivePurchase(item.id, batch.id)?.id ?? null
    }
  }
  const restoreBatch = (batch: Tables<'batches'>, stamp: string) => {
    batch.deleted_at = null
    for (const a of state.adjustments) if (a.batch_id === batch.id && a.deleted_at === stamp) a.deleted_at = null
    for (const item of state.shoppingItems) {
      if (!item.deleted_at && item.bought_batch_id === null && batch.shopping_item_id === item.id) item.bought_batch_id = batch.id
    }
  }
  const softDeleteMeal = (meal: PantryMealRow, stamp: string) => {
    if (meal.deleted_at) return
    meal.deleted_at = stamp
    const gone = state.unreadCheckins.filter((c) => c.planned_meals?.id === meal.id)
    state.unreadCheckins = state.unreadCheckins.filter((c) => !gone.includes(c))
    state.deletedUnreadCheckins.push(...gone)
  }
  const restoreMeal = (meal: PantryMealRow) => {
    meal.deleted_at = null
    const back = state.deletedUnreadCheckins.filter((c) => c.planned_meals?.id === meal.id)
    state.deletedUnreadCheckins = state.deletedUnreadCheckins.filter((c) => !back.includes(c))
    state.unreadCheckins.push(...back)
  }
  type TrashRow = { id: string; deleted_at: string | null }
  const eachTarget = <T extends TrashRow>(rows: readonly T[], ids: readonly string[], guard: (r: T) => boolean, act: (r: T) => void) => {
    for (const r of rows) if (ids.includes(r.id) && guard(r)) act(r)
  }
  const liveRow = (r: TrashRow) => !r.deleted_at
  const anyRow = (_r: TrashRow) => true
  const stampRow = (r: TrashRow, stamp: string) => { r.deleted_at = stamp }
  const softDeleteByTable = (table: string, ids: string[], stamp: string) => {
    const configs: Record<string, () => void> = {
      ingredients: () => {
        for (const id of ids) if (state.recipeLines.some((l) => l.ingredientId === id)) throw new ApiError('still referenced', '23503')
        eachTarget(state.ingredients, ids, liveRow, (ing) => {
          ing.deleted_at = stamp
          for (const b of state.batches) if (b.ingredient_id === ing.id) softDeleteBatch(b, stamp)
          for (const a of state.adjustments) if (a.ingredient_id === ing.id && !a.deleted_at) a.deleted_at = stamp
          for (const item of state.shoppingItems) if (item.ingredient_id === ing.id && !item.deleted_at) item.deleted_at = stamp
        })
      },
      recipes: () => {
        for (const id of ids) if (live(state.meals).some((m) => m.recipe_id === id)) throw new ApiError('still referenced', '23503')
        eachTarget(state.recipes, ids, anyRow, (r) => { r.deleted_at = stamp; syncRecipeLines(r) })
      },
      planned_meals: () => eachTarget(state.meals, ids, anyRow, (m) => softDeleteMeal(m, stamp)),
      batches: () => eachTarget(state.batches, ids, anyRow, (b) => softDeleteBatch(b, stamp)),
      adjustments: () => eachTarget(state.adjustments, ids, liveRow, (a) => stampRow(a, stamp)),
      snapshots: () => { if (state.snapshot) eachTarget([state.snapshot], ids, liveRow, (r) => stampRow(r, stamp)) },
      shopping_items: () => eachTarget(state.shoppingItems, ids, liveRow, (i) => stampRow(i, stamp)),
    }
    const run = configs[table]
    if (!run) throw new ApiError('not faked: trash.softDelete')
    run()
  }
  const restoreByTable = (table: string, ids: string[]) => {
    const clear = (r: TrashRow) => { r.deleted_at = null }
    const configs: Record<string, () => void> = {
      ingredients: () => eachTarget(state.ingredients, ids, (r) => !!r.deleted_at, (ing) => {
        const stamp = ing.deleted_at!
        ing.deleted_at = null
        for (const b of state.batches) if (b.ingredient_id === ing.id && b.deleted_at === stamp) restoreBatch(b, stamp)
        for (const a of state.adjustments) if (a.ingredient_id === ing.id && a.deleted_at === stamp) a.deleted_at = null
        for (const item of state.shoppingItems) if (item.ingredient_id === ing.id && item.deleted_at === stamp) item.deleted_at = null
      }),
      recipes: () => eachTarget(state.recipes, ids, anyRow, (r) => { r.deleted_at = null; syncRecipeLines(r) }),
      planned_meals: () => eachTarget(state.meals, ids, anyRow, (m) => restoreMeal(m)),
      batches: () => eachTarget(state.batches, ids, (r) => !!r.deleted_at, (b) => restoreBatch(b, b.deleted_at!)),
      adjustments: () => eachTarget(state.adjustments, ids, anyRow, clear),
      snapshots: () => { if (state.snapshot) eachTarget([state.snapshot], ids, anyRow, clear) },
      shopping_items: () => eachTarget(state.shoppingItems, ids, anyRow, clear),
    }
    const run = configs[table]
    if (!run) throw new ApiError('not faked: trash.restore')
    run()
  }
  const buyItemOrThrow = (b: Parameters<DataPort['shop']['buy']>[0]) => {
    if (!(b.qty > 0)) throw new ApiError('amount must be more than zero', '22023')
    const item = b.shoppingItemId ? live(state.shoppingItems).find((i) => i.id === b.shoppingItemId) : undefined
    if (b.shoppingItemId && !item) throw new ApiError(`shopping item ${b.shoppingItemId} is missing or deleted`, '23503')
    if (item && !item.ingredient_id) throw new ApiError('free-text shopping item has no ingredient to buy', '22023')
    return item
  }
  const ensureBuyBatch = (b: Parameters<DataPort['shop']['buy']>[0], item: ReturnType<typeof buyItemOrThrow>) => {
    if (state.batches.some((x) => x.id === b.batchId)) return
    state.batches.push(row.batch({
      id: b.batchId, ingredient_id: item ? item.ingredient_id! : b.ingredientId, shopping_item_id: item?.id ?? null,
      qty: b.qty, expires_on: b.expiresOn, added_at: b.addedAt,
    }))
  }
  const api: DataPort = {
    auth: track('auth', {
      currentUserId: () => state.userId,
      session: (): AuthSession | null => (state.userId ? { userId: state.userId, metadata: {} } : null),
            signIn: () => { state.recoveryPending = false },
      signUp: (email) => {
        state.signUpEmails.push(email)
        if (state.signUpNeedsConfirmation) {
          state.userId = null
          return { needsConfirmation: true }
        }
        return { needsConfirmation: false }
      },
      resendConfirmation: (email) => { state.resendEmails.push(email) },
      requestPasswordReset: (email, redirectTo) => { state.resetRequests.push({ email, redirectTo }) },
      updatePassword: (password) => {
        if (!state.userId) throw new ApiError('not signed in', '401')
        state.password = password
        state.recoveryPending = false
      },
      recoveryPending: () => state.recoveryPending,
      signInWithGoogle: () => {},
      signOut: () => { state.userId = null; state.recoveryPending = false },
            verifyUser: () => 'ok' as const,
    }),
    household: track('household', {
      settings: () => state.household,
      current: () => state.householdRow,
      update: (patch) => { Object.assign(state.household, patch) },
      rotateInviteCode: () => {
        if (state.householdRow) state.householdRow.invite_code = `ROTATED-${++seq}`
      },
      create: (name, _displayName, timezone) => {
        state.householdRow = { id: 'h-new', name, invite_code: 'NEWCODE' }
        state.household.timezone = timezone ?? 'Europe/Rome'
      },
      join: (code) => {
        if (code !== state.householdRow?.invite_code) throw new ApiError('invalid invite code')
      },
      members: () => [...state.members].sort((a, b) => (a.display_name ?? '').localeCompare(b.display_name ?? '')),
      setMemberName: (userId, displayName) => {
        const m = state.members.find((x) => x.user_id === userId)
        if (m) m.display_name = displayName
      },
    }),
    recipes: track('recipes', {
      list: () => [...live(state.recipes)].sort((a, b) => a.name.localeCompare(b.name)),
      options: () => [...live(state.recipes)].sort((a, b) => a.name.localeCompare(b.name)).map((r) => ({ id: r.id, name: r.name, serves: r.serves })),
      planned: (recipeId) => {
        const cutoff = liveSnapshot()?.on_date
        return live(state.meals)
          .filter((m) => m.recipe_id === recipeId && (!cutoff || m.date > cutoff))
          .sort((a, b) => a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot))
      },
      save: (input) => {
        const lines = input.lines.map((l) => {
          const ing = state.ingredients.find((i) => i.id === l.ingredient_id)
          return { ingredient_id: l.ingredient_id, qty_per_portion: l.qty_per_portion, ingredients: { name: ing?.name ?? '', unit: ing?.unit ?? 'g' } }
        })
        const existing = input.id ? state.recipes.find((r) => r.id === input.id) : undefined
        const previousName = existing?.name
        const target = existing ?? row.recipe({ name: input.name })
        Object.assign(target, { name: input.name, instructions: input.instructions, tags: input.tags, serves: input.serves, recipe_ingredients: lines })
        if (!existing) state.recipes.push(target)
                        syncRecipeLines(target, previousName)
      },
    }),
    plan: track('plan', {
      add: (input) => { state.meals.push(row.plannedMeal(input)) },
      move: (id, to) => {
        const m = state.meals.find((x) => x.id === id)
        if (m) Object.assign(m, to)
      },
      setPortions: (id, portions) => {
        const m = state.meals.find((x) => x.id === id)
        if (m) m.portions = portions
      },
      setCook: (id, cookId) => {
        const m = state.meals.find((x) => x.id === id)
        if (m) m.cook_id = cookId
      },
    }),
    ingredients: track('ingredients', {
      list: () => [...live(state.ingredients)].sort((a, b) => a.name.localeCompare(b.name)),
      usage: (ingredientId) => state.recipeLines.filter((l) => l.ingredientId === ingredientId).map((l) => l.recipeName),
      save: (ingredientId, input) => {
        if (live(state.ingredients).some((i) => i.id !== ingredientId && i.name.toLowerCase() === input.name?.toLowerCase())) {
          throw new ApiError('duplicate key value violates unique constraint', '23505')
        }
        const existing = state.ingredients.find((i) => i.id === ingredientId)
        if (existing) Object.assign(existing, input)
        else state.ingredients.push(row.ingredient(input))
      },
      create: (input) => {
        if (live(state.ingredients).some((i) => i.name.toLowerCase() === input.name?.toLowerCase())) {
          throw new ApiError('duplicate key value violates unique constraint', '23505')
        }
        const created = row.ingredient({ name: input.name, unit: input.unit })
        state.ingredients.push(created)
        return created.id
      },
      setOnHand: (ingredientId, onHand) => {
        const i = state.ingredients.find((x) => x.id === ingredientId)
        if (i) i.on_hand = onHand
      },
    }),
    pantry: track('pantry', {
      rows: () => ({
        batches: live(state.batches),
        meals: live(state.meals),
        adjustments: live(state.adjustments),
        snapshot: visibleSnapshot(),
        ingredients: live(state.ingredients),
        version: state.version,
      }),
      saveEdits: (edits) => {
        state.savedEdits.push(edits)
        if (edits.newBatches.some((b) => !(b.qty > 0))) throw new ApiError('amount must be more than zero', '22023')
        const stamp = now()
        for (const a of edits.adjustments) {
          if (!live(state.batches).some((b) => b.id === a.batch_id)) continue
          state.adjustments.push({
            at: stamp, batch_id: a.batch_id, created_at: stamp, created_by: state.userId, deleted_at: null, deleted_by: null,
            household_id: state.household.id, id: id(), ingredient_id: a.ingredient_id, kind: a.kind,
            qty: a.kind === 'set' ? a.qty : null, recorded_at: stamp, updated_at: null, updated_by: null,
          })
        }
        for (const b of edits.newBatches) {
          state.batches.push(row.batch({
            added_at: stamp, created_at: stamp, expires_on: b.expires_on, ingredient_id: b.ingredient_id, qty: b.qty, recorded_at: stamp,
          }))
        }
        for (const e of edits.expiries) {
          const batch = state.batches.find((b) => b.id === e.batch_id)
          if (batch) batch.expires_on = e.expires_on
        }
      },
    }),
    shop: track('shop', {
      list: () =>
        live(state.shoppingItems).map((i) => {
          const ing = state.ingredients.find((x) => x.id === i.ingredient_id)
          return { ...i, ingredients: ing ? { name: ing.name, unit: ing.unit, category: ing.category } : null }
        }),
      addItem: (item) => {
        state.shoppingItems.push(row.shoppingItem(item))
      },
      setMealSkip: (mealId, skip) => {
        const m = state.meals.find((x) => x.id === mealId)
        if (m) m.skip_shopping = skip
      },
      buy: (b) => {
        const item = buyItemOrThrow(b)
        ensureBuyBatch(b, item)
        const alreadyPurchased = !!item && live(state.batches).some((x) => x.shopping_item_id === item.id && x.id !== b.batchId)
        const own = state.batches.find((x) => x.id === b.batchId)
        if (item && !item.bought_batch_id && own && !own.deleted_at) item.bought_batch_id = b.batchId
        return { batchId: b.batchId, alreadyPurchased }
      },
      setChecked: (itemId, checked) => {
        const i = state.shoppingItems.find((x) => x.id === itemId)
        if (i) i.checked = checked
      },
      unbuy: (batchId) => {
        const batch = state.batches.find((b) => b.id === batchId)
        if (!batch || batch.deleted_at) return
        batch.deleted_at = NOW
        for (const i of state.shoppingItems) {
          if (i.bought_batch_id !== batchId && batch.shopping_item_id !== i.id) continue
          const other = firstLivePurchase(i.id)
          i.bought_batch_id = other?.id ?? null
        }
      },
    }),
    checkins: track('checkins', {
      unread: () => [...state.unreadCheckins],
      answer: (mealId, answer) => answerCheckin(mealId, answer),
      setNotCooked: (mealId, notCooked) => {
        const m = state.meals.find((x) => x.id === mealId)
        if (m) m.not_cooked = notCooked
        if (notCooked) state.unreadCheckins = state.unreadCheckins.filter((c) => c.planned_meals?.id !== mealId)
      },
      saveMealLines: (mealId, lines: MealAmount[]) => {
        const m = state.meals.find((x) => x.id === mealId)
        const payload = mealLinesPayload(lines)
        if (m) m.planned_meal_lines = payload.map((l) => ({ ingredient_id: l.ingredient_id, qty_total: l.qty_total }))
      },
      slotEndTimes: () => ({ slots: state.household.slots, slot_end_times: state.household.slot_end_times }),
      saveSlotEndTimes: (times) => { state.household.slot_end_times = times },
      finishShopping: (onDate, batches, answers, expectedAt) => {
        if ((expectedAt ?? undefined) !== state.version) throw new ApiError(PANTRY_CHANGED_MESSAGE, VERSION_CONFLICT)
        const unknown = batches.find((b) => !live(state.batches).some((x) => x.id === b.batch_id))
        if (unknown) throw new ApiError(`snapshot names unknown batch ${unknown.batch_id}`, '23503')
        for (const a of answers) if (!ANSWERS.includes(a.answer)) throw new ApiError(`unknown answer ${a.answer}`, '22023')
        for (const a of answers) answerCheckin(a.meal_id, a.answer)
        state.snapshot = row.snapshot({
          id: id(),
          on_date: onDate,
          taken_at: now(),
          snapshot_batches: batches.map((b) => ({ batch_id: b.batch_id, qty: b.qty })),
        })
        for (const item of state.shoppingItems) {
          if (item.deleted_at) continue
          if (item.bought_batch_id || live(state.batches).some((b) => b.shopping_item_id === item.id)) item.deleted_at = now()
        }
        for (const m of state.meals) if (m.skip_shopping) m.skip_shopping = false
        state.unreadCheckins = []
        state.version = `${now()}#${++seq}`
        state.finishedShopping.push({ onDate, batches, answers, expectedAt })
      },
    }),
    live: {
      subscribeHouseholdEvents: (_topic: string, onEvent: (by: string | null) => void) => {
        listeners.add(onEvent)
        return () => { listeners.delete(onEvent) }
      },
      onSessionChange: (onChange: (signedIn: boolean) => void) => {
        sessionListeners.add(onChange)
        return () => { sessionListeners.delete(onChange) }
      },
      onPasswordRecovery: (cb: () => void) => {
        recoveryListeners.add(cb)
        return () => { recoveryListeners.delete(cb) }
      },
    },
    account: track('account', {
            exportData: () => ({ user: state.userId }),
      deleteAccount: () => { state.userId = null },
    }),
    push: track('push', {
      saveSubscription: (endpoint) => { if (!state.pushEndpoints.includes(endpoint)) state.pushEndpoints.push(endpoint) },
      deleteSubscription: (endpoint) => { state.pushEndpoints = state.pushEndpoints.filter((e) => e !== endpoint) },
      prefs: () => state.prefs,
      ensurePrefs: (defaults) => { state.prefs ??= defaults },
      savePrefs: (prefs) => { state.prefs = prefs },
      test: () => state.pushTest,
    }),
    trash: track('trash', {
      softDelete: (table, ids) => softDeleteByTable(table, ids, now()),
      restore: (table, ids) => restoreByTable(table, ids),
    }),
  }
  return {
    ...api,
    state,
    calls,
    emitHouseholdEvent: (by) => { for (const l of listeners) l(by) },
    emitSessionChange: (signedIn) => { for (const l of sessionListeners) l(signedIn) },
    emitPasswordRecovery: () => { state.recoveryPending = true; for (const l of recoveryListeners) l() },
    failNext: (call, error = new Error(`fake failure: ${call}`)) => void failures.set(call, error) }
}