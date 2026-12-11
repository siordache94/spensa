import { adminClient, loadHousehold, loadMembers, sendPush, webhookGuard } from '../_shared/push.ts'
import { reply } from '../_shared/http.ts'
import { runCheckins } from '../_shared/checkin.ts'
import { flushList } from '../_shared/list.ts'
import { expiringForReminder, expiryPush, reminderDue } from '../../../src/lib/notify.ts'
Deno.serve(async (req) => {
  const blocked = webhookGuard(req)
  if (blocked) return blocked
  const body = await req.json().catch(() => ({})) as { now?: string }
  const now = body.now ? new Date(body.now) : new Date()
  const admin = adminClient()
  const { data: subs, error } = await admin.from('push_subscriptions').select('user_id')
  if (error) return reply(500, { error: 'failed' })
  const { data: mem } = await admin.from('household_members').select('household_id').in('user_id', [...new Set((subs ?? []).map((s) => s.user_id))])
  const households = [...new Set((mem ?? []).map((m) => m.household_id))]
  const day = (n: number) => new Date(now.getTime() + n * 86_400_000).toISOString().slice(0, 10)
  const { data: recent } = await admin.from('planned_meals').select('household_id').is('deleted_at', null).eq('not_cooked', false)
    .gte('date', day(-2)).lte('date', day(1))
  const withMeals = [...new Set((recent ?? []).map((m) => m.household_id))]
  const visit = [...new Set([...households, ...withMeals])]
  const report: unknown[] = []
  for (const hid of visit) {
    const subscribed = households.includes(hid)
    try {
      if (!subscribed) {
        const hh = await loadHousehold(admin, hid, now)
        const checkins = await runCheckins(admin, hh, await loadMembers(admin, hid), now)
        if (checkins.length) report.push({ household: hid, checkins })
        continue
      }
      const swept = await flushList(admin, hid)
      const hh = await loadHousehold(admin, hid, now)
      const members = await loadMembers(admin, hid)
      await admin.rpc('push_list_refresh', { hid, keys: hh.keys() })
      const reminders: unknown[] = []
      for (const m of members) {
        if (!reminderDue(now, hh.tz, m.expiry_time, m.expiry_checked_on)) continue
        const items = expiringForReminder(hh.events, hh.remaining(), hh.names, hh.today, hh.reminderDays)
        const push = expiryPush(items, hh.today)
        const result = push ? await sendPush(admin, [m.user_id], push) : null
        const retry = !!result && result.sent === 0 && result.failed > 0
        if (!retry) await admin.from('push_prefs').upsert({ user_id: m.user_id, expiry_checked_on: hh.today }, { onConflict: 'user_id' })
        reminders.push({ user: m.user_id, items: items.length, result, retry })
      }
      const checkins = await runCheckins(admin, hh, members, now)
      report.push({ household: hid, swept, reminders, checkins })
    } catch (e) {
      console.error('push-cron household failed', hid, e)
      report.push({ household: hid, error: String(e) })
    }
  }
  return reply(200, { at: now.toISOString(), report })
})