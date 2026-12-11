import type { Tables, TablesInsert } from '../database.types.ts'
import type { Day, MealAmount } from '../../domain/replay.ts'
import type { FinishAnswer } from '../../domain/checkinAnswers.ts'
import type { PantryEdits } from '../../domain/pantryEdits.ts'
import type { CheckinAnswer } from '../checkin.ts'
export class ApiError extends Error {
  code: string | undefined
  status: number | undefined
  constructor(message: string, code?: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}
export const VERSION_CONFLICT = '40001'
export const PANTRY_CHANGED_MESSAGE = 'The pantry changed on the other phone — review and finish again'
export type Ingredient = Tables<'ingredients'>
export type IngredientInput = TablesInsert<'ingredients'>
type SoftTable =
  | 'ingredients'
  | 'recipes'
  | 'recipe_ingredients'
  | 'planned_meals'
  | 'batches'
  | 'adjustments'
  | 'snapshots'
  | 'shopping_items'
export type HouseholdSettings = Pick<
  Tables<'households'>,
  'id' | 'timezone' | 'expiring_days' | 'horizon_days' | 'expiry_reminder_days' | 'slots' | 'slot_end_times'
>
export type HouseholdRow = Pick<Tables<'households'>, 'id' | 'name' | 'invite_code'>
export type HouseholdUpdate = Partial<Pick<Tables<'households'>, 'name' | 'timezone' | 'expiring_days' | 'horizon_days' | 'expiry_reminder_days' | 'slots'>>
export type Member = { user_id: string; display_name: string | null }
export type AuthSession = { userId: string; metadata: Record<string, unknown> }
export type PushPrefsRow = Pick<Tables<'push_prefs'>, 'list_changes' | 'meal_checkins' | 'expiry_time'>
export type PushTestResult = { sent: number; gone: number; failed: number }
export type Recipe = Tables<'recipes'> & {
  recipe_ingredients: {
    ingredient_id: string
    qty_per_portion: number | null
    ingredients: { name: string; unit: Tables<'ingredients'>['unit'] }
  }[]
}
type RecipeOption = Pick<Tables<'recipes'>, 'id' | 'name' | 'serves'>
export type RecipeSave = {
  id: string | null
  name: string
  instructions: string
  tags: string[]
  serves: number
  lines: { ingredient_id: string; qty_per_portion: number | null }[]
}
type PlannedMeal = Tables<'planned_meals'>
export type PlannedMealInput = TablesInsert<'planned_meals'>
export type PantryMealRow = Tables<'planned_meals'> & {
  planned_meal_lines: { ingredient_id: string; qty_total: number | string | null }[]
  recipes: { id: string; name: string; recipe_ingredients: { ingredient_id: string; qty_per_portion: number | string | null }[] } | null
}
export type PantrySnapshotRow = Tables<'snapshots'> & { snapshot_batches: { batch_id: string; qty: number | string }[] }
export type ShoppingItemRow = Tables<'shopping_items'> & { ingredients: Pick<Tables<'ingredients'>, 'name' | 'unit' | 'category'> | null }
export type ShoppingItemInput = Pick<TablesInsert<'shopping_items'>, 'ingredient_id' | 'text'>
export type UnreadCheckinRow = {
  id: string
  created_at: string
  planned_meals: { id: string; date: string; slot: string; portions: number; cook_id: string | null; recipes: { name: string } | null } | null
}
type SlotSettings = Pick<Tables<'households'>, 'slots' | 'slot_end_times'>
export type SnapshotBatch = { batch_id: string; qty: number }
export type PantryRows = {
  batches: Tables<'batches'>[]
  meals: PantryMealRow[]
  adjustments: Tables<'adjustments'>[]
  snapshot: PantrySnapshotRow | undefined
  ingredients: Tables<'ingredients'>[]
  version: string | undefined
}
export type Buy = {
  ingredientId: string
  name: string
  unit: Tables<'ingredients'>['unit']
  qty: number
  expiresOn: Day | null
  shoppingItemId?: string
  batchId: string
  addedAt: string
}
export type BuyResult = {
  batchId: string
  alreadyPurchased: boolean
}
export interface DataPort {
  auth: {
    currentUserId(): Promise<string | null>
    session(): Promise<AuthSession | null>
    signIn(email: string, password: string): Promise<void>
    signUp(email: string, password: string, inviteCode: string | undefined): Promise<{ needsConfirmation: boolean }>
    resendConfirmation(email: string): Promise<void>
    requestPasswordReset(email: string, redirectTo: string): Promise<void>
    updatePassword(password: string): Promise<void>
    recoveryPending(): Promise<boolean>
    signInWithGoogle(redirectTo: string): Promise<void>
    signOut(scope: 'global' | 'local'): Promise<void>
    verifyUser(): Promise<'ok' | 'invalid' | 'unreachable'>
  }
  household: {
    settings(): Promise<HouseholdSettings>
    current(): Promise<HouseholdRow | null>
    update(patch: HouseholdUpdate): Promise<void>
    rotateInviteCode(): Promise<void>
    create(name: string, displayName: string | undefined, timezone: string | undefined): Promise<void>
    join(code: string, displayName: string | undefined): Promise<void>
    members(): Promise<Member[]>
    setMemberName(userId: string, displayName: string): Promise<void>
  }
  recipes: {
    list(): Promise<Recipe[]>
    options(): Promise<RecipeOption[]>
    planned(recipeId: string): Promise<PlannedMeal[]>
    save(input: RecipeSave): Promise<void>
  }
  plan: {
    add(row: PlannedMealInput): Promise<void>
    move(id: string, to: { date: string; slot: string; position: number }): Promise<void>
    setPortions(id: string, portions: number): Promise<void>
    setCook(id: string, cookId: string | null): Promise<void>
  }
  ingredients: {
    list(): Promise<Ingredient[]>
    usage(ingredientId: string): Promise<string[]>
    save(id: string | null, row: IngredientInput): Promise<void>
    create(row: Pick<IngredientInput, 'name' | 'unit'>): Promise<string>
    setOnHand(id: string, onHand: boolean): Promise<void>
  }
  pantry: {
    rows(): Promise<PantryRows>
    saveEdits(edits: PantryEdits): Promise<void>
  }
  shop: {
    list(): Promise<ShoppingItemRow[]>
    addItem(item: ShoppingItemInput): Promise<void>
    setMealSkip(mealId: string, skip: boolean): Promise<void>
    buy(b: Buy): Promise<BuyResult>
    setChecked(itemId: string, checked: boolean): Promise<void>
    unbuy(batchId: string): Promise<void>
  }
  checkins: {
    unread(): Promise<UnreadCheckinRow[]>
    answer(mealId: string, answer: CheckinAnswer): Promise<boolean>
    setNotCooked(mealId: string, notCooked: boolean): Promise<void>
    saveMealLines(mealId: string, lines: MealAmount[]): Promise<void>
    slotEndTimes(): Promise<SlotSettings>
    saveSlotEndTimes(times: Record<string, string>): Promise<void>
    finishShopping(onDate: Day, batches: SnapshotBatch[], answers: FinishAnswer[], expectedAt: string | null): Promise<void>
  }
  live: {
    subscribeHouseholdEvents(topic: string, onEvent: (by: string | null) => void): () => void
    onSessionChange(onChange: (signedIn: boolean) => void): () => void
    onPasswordRecovery(cb: () => void): () => void
  }
  account: {
    exportData(): Promise<unknown>
    deleteAccount(): Promise<void>
  }
  push: {
    saveSubscription(endpoint: string, p256dh: string, auth: string): Promise<void>
    deleteSubscription(endpoint: string): Promise<void>
    prefs(): Promise<PushPrefsRow | null>
    ensurePrefs(defaults: PushPrefsRow): Promise<void>
    savePrefs(prefs: PushPrefsRow): Promise<void>
    test(): Promise<PushTestResult>
  }
  trash: {
    softDelete(table: SoftTable, ids: string[]): Promise<void>
    restore(table: SoftTable, ids: string[]): Promise<void>
  }
}