import { isEndTime, type SlotEndTimes } from './checkin.ts'
export type SlotTimeChangeEvent = { currentTarget: { value: string } }
type SlotTimeUpdater = (times: SlotEndTimes) => SlotEndTimes
export const initialSlotTimes = (resolved: SlotEndTimes): SlotEndTimes => ({ ...resolved })
export function slotTimeEdit(event: SlotTimeChangeEvent, slot: string): SlotTimeUpdater {
  const value = event.currentTarget.value
  return (times) => ({ ...times, [slot]: value })
}
export const slotTimesValid = (slots: string[], times: SlotEndTimes): boolean =>
  slots.every((s) => isEndTime(times[s] ?? ''))
export const slotTimesChanged = (slots: string[], times: SlotEndTimes, saved: SlotEndTimes): boolean =>
  slots.some((s) => times[s] !== saved[s])
export const slotTimesPayload = (slots: string[], times: SlotEndTimes): SlotEndTimes =>
  Object.fromEntries(slots.map((s) => [s, times[s]]))