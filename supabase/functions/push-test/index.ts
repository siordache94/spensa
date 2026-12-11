import { adminClient, sendPush } from '../_shared/push.ts'
import { callerId, methodGuard, reply } from '../_shared/http.ts'
Deno.serve(async (req) => {
  const blocked = methodGuard(req)
  if (blocked) return blocked
  const admin = adminClient()
  const uid = await callerId(admin, req)
  if (!uid) return reply(401, { error: 'Not signed in' })
  try {
    const result = await sendPush(admin, [uid], {
      title: 'Spensa', body: 'Notifications work. This is a test.', kind: 'test', url: '/settings',
    })
    if (result.sent + result.gone + result.failed === 0) return reply(404, { error: 'No device is subscribed. Turn notifications on first.' })
    return reply(200, result)
  } catch (e) {
    console.error('push-test failed', e)
    return reply(500, { error: 'Could not send the test notification.' })
  }
})