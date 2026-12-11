import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types.ts'
function create(): SupabaseClient<Database> {
  const url = new URL(import.meta.env.VITE_SUPABASE_URL)
  if (['127.0.0.1', 'localhost'].includes(url.hostname)) url.hostname = window.location.hostname
  return createClient<Database>(url.origin, import.meta.env.VITE_SUPABASE_ANON_KEY)
}
let client: SupabaseClient<Database> | undefined
export const supabase: SupabaseClient<Database> = new Proxy({} as SupabaseClient<Database>, {
  get: (_, prop) => Reflect.get((client ??= create()), prop),
})