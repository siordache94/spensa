import { execFileSync } from 'node:child_process'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
const DEV_ACCOUNTS = [
  { email: 'alice@spensa.dev', password: 'spensa-dev', displayName: 'Alice' },
  { email: 'bob@spensa.dev', password: 'spensa-dev', displayName: 'Bob' },
] as const
const HOUSEHOLD = 'Dev house'
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '0.0.0.0', '[::1]', '::1'])
type Env = { supabaseUrl?: string; anonKey?: string }
function statusEnv(): Record<string, string> | null {
  try {
    const out = execFileSync('npx', ['supabase', 'status', '-o', 'env'], {
      encoding: 'utf8',
      timeout: 10_000,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const pairs = out
      .trim()
      .split('\n')
      .map((line) => {
        const at = line.indexOf('=')
        return at < 0 ? null : ([line.slice(0, at), line.slice(at + 1).replace(/^"|"$/g, '')] as const)
      })
      .filter((pair): pair is readonly [string, string] => pair !== null && pair[0].length > 0)
    return Object.fromEntries(pairs)
  } catch {
    return null
  }
}
async function findUser(admin: SupabaseClient, email: string): Promise<string | null> {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw error
    const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email)
    if (user) return user.id
    if (data.users.length < 200) return null
  }
  return null
}
async function ensureUser(admin: SupabaseClient, account: (typeof DEV_ACCOUNTS)[number]): Promise<void> {
  const id = await findUser(admin, account.email)
  if (id) {
    const { error } = await admin.auth.admin.updateUserById(id, { password: account.password, email_confirm: true })
    if (error) throw error
    return
  }
  const { error } = await admin.auth.admin.createUser({
    email: account.email,
    password: account.password,
    email_confirm: true,
  })
  if (error) throw error
}
async function ensureHousehold(url: string, anonKey: string, account: (typeof DEV_ACCOUNTS)[number]): Promise<void> {
  const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const signedIn = await client.auth.signInWithPassword({ email: account.email, password: account.password })
  if (signedIn.error) throw signedIn.error
  const member = await client.from('household_members').select('household_id').limit(1).maybeSingle()
  if (member.error) throw member.error
  if (member.data) return
  if (account === DEV_ACCOUNTS[0]) {
    const created = await client.rpc('create_household', {
      name: HOUSEHOLD,
      display_name: account.displayName,
      timezone: 'Europe/Rome',
    })
    if (created.error) throw created.error
    return
  }
  const first = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const firstIn = await first.auth.signInWithPassword({ email: DEV_ACCOUNTS[0].email, password: DEV_ACCOUNTS[0].password })
  if (firstIn.error) throw firstIn.error
  const household = await first.from('households').select('invite_code').maybeSingle()
  if (household.error) throw household.error
  if (household.data) {
    const joined = await client.rpc('join_household', { code: household.data.invite_code, display_name: account.displayName })
    if (joined.error) throw joined.error
  } else {
    const created = await client.rpc('create_household', {
      name: HOUSEHOLD,
      display_name: account.displayName,
      timezone: 'Europe/Rome',
    })
    if (created.error) throw created.error
  }
}
const day = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return d.toISOString().slice(0, 10) }
const at = (offset: number, hour: number) => { const d = new Date(); d.setDate(d.getDate() + offset); d.setHours(hour, 0, 0, 0); return d.toISOString() }
type Row = Record<string, unknown>
async function insertAll(admin: SupabaseClient, table: string, rows: Row[]): Promise<Row[]> {
  const { data, error } = await admin.from(table).insert(rows).select()
  if (error) throw new Error(`seed ${table}: ${error.message}`)
  return (data ?? []) as Row[]
}
async function seedDemoData(admin: SupabaseClient, householdId: string, aliceId: string, bobId: string): Promise<void> {
  const existing = await admin.from('ingredients').select('id', { count: 'exact', head: true }).eq('household_id', householdId)
  if (existing.error) throw existing.error
  if ((existing.count ?? 0) > 0) return
  const H = { household_id: householdId }
  const ingredients = await insertAll(admin, 'ingredients', [
    { ...H, name: 'Penne', unit: 'g', category: 'Dry goods', pack_size: 500, shelf_life_days: 365, min_stock: null, on_hand: false },
    { ...H, name: 'Eggs', unit: 'count', category: 'Dairy & eggs', pack_size: 6, shelf_life_days: 14, min_stock: 6, on_hand: false },
    { ...H, name: 'Milk', unit: 'ml', category: 'Dairy & eggs', pack_size: 1000, shelf_life_days: 7, min_stock: 500, on_hand: false },
    { ...H, name: 'Chicken breast', unit: 'g', category: 'Meat & fish', pack_size: 400, shelf_life_days: 3, min_stock: null, on_hand: false },
    { ...H, name: 'Spinach', unit: 'g', category: 'Fruit & veg', pack_size: 200, shelf_life_days: 5, min_stock: null, on_hand: false },
    { ...H, name: 'Garlic', unit: 'count', category: 'Fruit & veg', pack_size: null, shelf_life_days: 30, min_stock: null, on_hand: false },
    { ...H, name: 'Tomato passata', unit: 'ml', category: 'Dry goods', pack_size: 400, shelf_life_days: 180, min_stock: 400, on_hand: false },
    { ...H, name: 'Parmesan', unit: 'g', category: 'Dairy & eggs', pack_size: 200, shelf_life_days: 21, min_stock: null, on_hand: false },
    { ...H, name: 'Butter', unit: 'g', category: 'Dairy & eggs', pack_size: 250, shelf_life_days: 30, min_stock: 100, on_hand: false },
    { ...H, name: 'Rice', unit: 'g', category: 'Dry goods', pack_size: 1000, shelf_life_days: 365, min_stock: null, on_hand: false },
    { ...H, name: 'Potato', unit: 'g', category: 'Fruit & veg', pack_size: 1000, shelf_life_days: 14, min_stock: null, on_hand: false },
    { ...H, name: 'Olive oil', unit: 'to_taste', category: 'Pantry', pack_size: null, shelf_life_days: null, min_stock: null, on_hand: true },
    { ...H, name: 'Sea salt', unit: 'to_taste', category: 'Pantry', pack_size: null, shelf_life_days: null, min_stock: null, on_hand: false },
  ])
  const ing = Object.fromEntries(ingredients.map((r) => [r.name as string, r.id as string]))
  const mkRecipe = async (name: string, serves: number, tags: string[], lines: [string, number | null][]): Promise<string> => {
    const [recipe] = await insertAll(admin, 'recipes', [{ ...H, name, serves, tags, instructions: `## ${name}\n\n1. Cook everything.\n2. Season, rest, serve.` }])
    await insertAll(admin, 'recipe_ingredients', lines.map(([ingredient, qty]) => ({ ...H, recipe_id: recipe.id, ingredient_id: ing[ingredient], qty_per_portion: qty })))
    return recipe.id as string
  }
  const pomodoro = await mkRecipe('Penne al pomodoro', 2, ['quick', 'veggie'], [['Penne', 100], ['Tomato passata', 100], ['Garlic', 0.5], ['Parmesan', 10], ['Olive oil', null]])
  const creamyChicken = await mkRecipe('Creamy chicken penne', 2, ['weeknight'], [['Penne', 100], ['Chicken breast', 150], ['Spinach', 75], ['Milk', 50], ['Parmesan', 15], ['Garlic', 0.5]])
  const eggFriedRice = await mkRecipe('Egg fried rice', 2, ['quick'], [['Rice', 150], ['Eggs', 2], ['Garlic', 0.5], ['Sea salt', null]])
  const omelette = await mkRecipe('Spinach omelette', 1, ['breakfast-y'], [['Eggs', 3], ['Milk', 30], ['Spinach', 40], ['Butter', 10]])
  const butteredPenne = await mkRecipe('Buttered penne', 2, [], [['Penne', 120], ['Butter', 20], ['Parmesan', 10]])
  const batch = async (ingredient: string, qty: number, addedOffset: number, expiresOffset: number | null, createdBy: string, shoppingItemId: string | null = null): Promise<string> => {
    const [row] = await insertAll(admin, 'batches', [{ ...H, ingredient_id: ing[ingredient], qty, added_at: day(addedOffset), expires_on: expiresOffset === null ? null : day(expiresOffset), created_by: createdBy, shopping_item_id: shoppingItemId }])
    return row.id as string
  }
  const penneBatch = await batch('Penne', 1500, -12, null, aliceId)
  const eggsExpired = await batch('Eggs', 4, -12, -2, aliceId)
  await batch('Eggs', 6, -1, 1, bobId)
  const milkBatch = await batch('Milk', 250, -3, 2, aliceId)
  await batch('Chicken breast', 300, -1, 0, bobId)
  await batch('Spinach', 100, -6, -1, aliceId)
  await batch('Spinach', 150, -1, 4, bobId)
  const passataBatch = await batch('Tomato passata', 200, -20, 160, aliceId)
  const parmesanBatch = await batch('Parmesan', 180, -4, 17, aliceId)
  const butterBatch = await batch('Butter', 50, -8, 22, bobId)
  const garlicBatch = await batch('Garlic', 3, -5, null, aliceId)
  const [potatoItem] = await insertAll(admin, 'shopping_items', [{ ...H, ingredient_id: ing.Potato, qty: 1000, text: null, checked: true, created_by: bobId }])
  const potatoBatch = await batch('Potato', 1000, -1, 13, bobId, potatoItem.id as string)
  await admin.from('shopping_items').update({ bought_batch_id: potatoBatch }).eq('id', potatoItem.id)
  const [snapshot] = await insertAll(admin, 'snapshots', [{ ...H, on_date: day(-2), taken_at: at(-2, 18), created_by: aliceId }])
  await insertAll(admin, 'snapshot_batches', [
    { ...H, snapshot_id: snapshot.id, batch_id: penneBatch, qty: 1500 },
    { ...H, snapshot_id: snapshot.id, batch_id: eggsExpired, qty: 4 },
    { ...H, snapshot_id: snapshot.id, batch_id: milkBatch, qty: 250 },
    { ...H, snapshot_id: snapshot.id, batch_id: parmesanBatch, qty: 180 },
    { ...H, snapshot_id: snapshot.id, batch_id: butterBatch, qty: 50 },
    { ...H, snapshot_id: snapshot.id, batch_id: garlicBatch, qty: 3 },
    { ...H, snapshot_id: snapshot.id, batch_id: passataBatch, qty: 200 },
  ])
  await insertAll(admin, 'adjustments', [
    { ...H, ingredient_id: ing.Penne, batch_id: penneBatch, kind: 'used', qty: 200, at: day(-1), created_by: aliceId },
    { ...H, ingredient_id: ing.Milk, batch_id: milkBatch, kind: 'used', qty: 50, at: day(-1), created_by: bobId },
  ])
  const meal = async (offset: number, slot: string, recipeId: string, portions: number, cookId: string | null, extra: Row = {}): Promise<string> => {
    const [row] = await insertAll(admin, 'planned_meals', [{ ...H, date: day(offset), slot, recipe_id: recipeId, portions, position: 0, cook_id: cookId, ...extra }])
    return row.id as string
  }
  await meal(-3, 'dinner', pomodoro, 2, aliceId)
  await meal(-2, 'lunch', omelette, 1, bobId)
  await meal(-1, 'dinner', eggFriedRice, 2, aliceId)
  await meal(-1, 'lunch', creamyChicken, 2, bobId, { not_cooked: true })
  await meal(0, 'lunch', pomodoro, 2, aliceId)
  const tonight = await meal(0, 'dinner', creamyChicken, 3, bobId)
  await meal(1, 'dinner', eggFriedRice, 2, null)
  await meal(2, 'dinner', butteredPenne, 2, aliceId, { skip_shopping: true })
  await meal(3, 'lunch', omelette, 2, bobId)
  await meal(5, 'dinner', pomodoro, 4, aliceId)
  await insertAll(admin, 'planned_meal_lines', [
    { ...H, planned_meal_id: tonight, ingredient_id: ing.Parmesan, qty_total: 80 },
    { ...H, planned_meal_id: tonight, ingredient_id: ing.Spinach, qty_total: 150 },
  ])
  await insertAll(admin, 'shopping_items', [
    { ...H, ingredient_id: ing.Rice, qty: 600, text: null, checked: false, created_by: aliceId },
    { ...H, ingredient_id: null, qty: null, text: 'Baking parchment', checked: false, created_by: bobId },
    { ...H, ingredient_id: null, qty: null, text: 'Dishwasher tablets', checked: false, created_by: aliceId },
  ])
}

export async function seedDevAccounts(env: Env): Promise<string[] | null> {
  const raw = env.supabaseUrl
  const anonKey = env.anonKey
  if (!raw || !anonKey) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (!LOOPBACK.has(url.hostname)) return null
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? statusEnv()?.SERVICE_ROLE_KEY
  if (!serviceKey) return null
  const admin = createClient(url.origin, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  for (const account of DEV_ACCOUNTS) {
    await ensureUser(admin, account)
    await ensureHousehold(url.origin, anonKey, account)
  }
  const aliceId = await findUser(admin, DEV_ACCOUNTS[0].email)
  const bobId = await findUser(admin, DEV_ACCOUNTS[1].email)
  if (aliceId && bobId) {
    const membership = await admin.from('household_members').select('household_id').eq('user_id', aliceId).limit(1).maybeSingle()
    if (membership.data) await seedDemoData(admin, membership.data.household_id as string, aliceId, bobId)
  }
  return DEV_ACCOUNTS.map((account) => `${account.email.padEnd(18)} ${account.password.padEnd(12)} ${account.displayName}`)
}