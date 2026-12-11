import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { FinishAnswer } from '../../domain/checkinAnswers.ts'
import type { Day, MealAmount } from '../../domain/replay.ts'
import { slotEnd, type CheckinAnswer, type SlotEndTimes } from '../checkin.ts'
import { defineCommand, invalidateKeys, useCommand } from './command.ts'
import { useApi } from './context.tsx'
import { keys } from './keys.ts'
import { ApiError, PANTRY_CHANGED_MESSAGE, VERSION_CONFLICT, type SnapshotBatch, type UnreadCheckinRow } from './port.ts'
export function mealOwnLines(meal: { planned_meal_lines?: { ingredient_id: string; qty_total: number | string | null }[] | null }): MealAmount[] | null {
  const l = meal.planned_meal_lines
  return l && l.length ? l.map((x) => ({ ingredientId: x.ingredient_id, qty: x.qty_total === null ? null : Number(x.qty_total) })) : null
}
export type UnreadCheckin = {
  id: string
  mealId: string
  createdAt: string
  date: Day
  slot: string
  portions: number
  cookId: string | null
  recipeName: string | null
}
const toUnread = (c: UnreadCheckinRow): UnreadCheckin[] => {
  const m = c.planned_meals
  return m ? [{ id: c.id, mealId: m.id, createdAt: c.created_at, date: m.date, slot: m.slot, portions: m.portions, cookId: m.cook_id, recipeName: m.recipes?.name ?? null }] : []
}
export function useUnreadCheckins() {
  const api = useApi()
  const q = useQuery({ queryKey: keys.checkins.unread(), queryFn: async () => (await api.checkins.unread()).flatMap(toUnread) })
  return { ...q, items: q.data ?? [], count: q.data?.length ?? 0 }
}
export function useCheckinsSync() {
  const qc = useQueryClient()
  const api = useApi()
  const { count, isSuccess } = useUnreadCheckins()
  useEffect(
    () => api.live.subscribeHouseholdEvents('checkins-signal', () => {
      void invalidateKeys(qc, [keys.checkins.all(), keys.pantry.all(), keys.household.all()])
    }),
    [api, qc],
  )
  useEffect(() => { if (isSuccess) void setAppBadge(count) }, [count, isSuccess])
}
async function setAppBadge(count: number): Promise<void> {
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
  try {
    if (count > 0) await nav.setAppBadge?.(count)
    else await nav.clearAppBadge?.()
  } catch {  }
}
export const answerCheckin = defineCommand<{ mealId: string; answer: CheckinAnswer }, boolean>({
  name: 'checkins.answer',
  run: (api, { mealId, answer }) => api.checkins.answer(mealId, answer),
  invalidates: () => [keys.checkins.all(), keys.pantry.all()],
  when: 'settled',
})
export const setNotCooked = defineCommand<{ mealId: string; value: boolean }>({
  name: 'checkins.setNotCooked',
  run: (api, { mealId, value }) => api.checkins.setNotCooked(mealId, value),
  invalidates: () => [keys.pantry.all(), keys.checkins.all()],
  when: 'settled',
})
export const saveMealLines = defineCommand<{ mealId: string; lines: MealAmount[] }>({
  name: 'checkins.saveMealLines',
  run: (api, { mealId, lines }) => api.checkins.saveMealLines(mealId, lines),
  invalidates: () => [keys.pantry.all()],
  when: 'settled',
})
const saveSlotEndTimes = defineCommand<SlotEndTimes>({
  name: 'household.saveSlotEndTimes',
  run: (api, times) => api.checkins.saveSlotEndTimes(times),
  invalidates: () => [keys.household.all()],
  when: 'settled',
})
export const finishShopping = defineCommand<{ onDate: Day; batches: SnapshotBatch[]; answers: FinishAnswer[]; expectedAt: string | null }>({
  name: 'checkins.finishShopping',
  run: async (api, { onDate, batches, answers, expectedAt }) => {
    try {
      await api.checkins.finishShopping(onDate, batches, answers, expectedAt)
    } catch (e) {
      if (e instanceof ApiError && e.code === VERSION_CONFLICT) throw new ApiError(PANTRY_CHANGED_MESSAGE, VERSION_CONFLICT)
      throw e
    }
  },
  invalidates: () => [keys.pantry.all(), keys.checkins.all()],
  when: 'settled',
})
export const isVersionConflict = (e: Error): boolean => e instanceof ApiError && e.code === VERSION_CONFLICT
export function useSlotEndTimes() {
  const api = useApi()
  const q = useQuery({
    queryKey: keys.household.slotEndTimes(),
    queryFn: async () => {
      const data = await api.checkins.slotEndTimes()
      const stored = (data.slot_end_times ?? {}) as SlotEndTimes
      return { slots: data.slots, stored, resolved: Object.fromEntries(data.slots.map((s) => [s, slotEnd(s, stored)])) as SlotEndTimes }
    },
  })
  return { ...q, slots: q.data?.slots ?? [], endTimes: q.data?.resolved ?? {}, stored: q.data?.stored ?? {} }
}
export const useSaveSlotEndTimes = () => useCommand(saveSlotEndTimes)