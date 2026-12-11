import { adminClient, loadHousehold, webhookGuard } from '../_shared/push.ts'
import { reply } from '../_shared/http.ts'
import { flushList } from '../_shared/list.ts'
import { LIST_WINDOW_SECONDS } from '../../../src/lib/notify.ts'
declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void }
Deno.serve(async (req) => {
  const blocked = webhookGuard(req)
  if (blocked) return blocked
  const body = await req.json().catch(() => null) as { household_id?: string; by?: string | null } | null
  if (!body?.household_id) return reply(400, { error: 'household_id required' })
  const admin = adminClient()
  try {
    const hid = body.household_id
    const keys = (await loadHousehold(admin, hid)).keys()
        const by = (body.by ?? null) as string
    const { data: opened, error } = await admin.rpc('push_list_observe', { hid, by, keys })
    if (error) throw new Error(error.message)
    if (opened) {
      EdgeRuntime.waitUntil(
        new Promise((r) => setTimeout(r, (LIST_WINDOW_SECONDS + 1) * 1000))
          .then(() => flushList(admin, hid))
          .then((r) => console.log('push-list flush', JSON.stringify(r)))
          .catch((e) => console.error('push-list flush failed', e)),
      )
    }
    return reply(202, { windowOpened: !!opened })
  } catch (e) {
    console.error('push-list failed', e)
    return reply(500, { error: 'failed' })
  }
})