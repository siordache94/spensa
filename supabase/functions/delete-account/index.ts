import { createClient } from 'jsr:@supabase/supabase-js@2'
import { callerId, methodGuard, reply } from '../_shared/http.ts'
Deno.serve(async (req) => {
  const blocked = methodGuard(req)
  if (blocked) return blocked
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const uid = await callerId(admin, req)
  if (!uid) return reply(401, { error: 'Not signed in' })
  const { error: purgeError } = await admin.rpc('purge_user', { uid })
  if (purgeError) {
    console.error('purge_user failed', purgeError)
    return reply(500, { error: 'Could not delete your data. Nothing was removed from your account; try again.' })
  }
  const { error: deleteError } = await admin.auth.admin.deleteUser(uid, false)
  if (deleteError) {
    console.error('deleteUser failed', deleteError)
    return reply(500, { error: 'Your data was removed but the account was not. Try again.' })
  }
  return reply(200, { deleted: true })
})