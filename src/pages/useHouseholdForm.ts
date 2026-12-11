import { useState } from 'react'
import { toast } from '../ui/toast.ts'
import { useCommand } from '../lib/api/command.ts'
import { deviceTimeZone, updateHousehold, type useHouseholdSettings } from '../lib/api/household.ts'
type HouseholdRow = NonNullable<ReturnType<typeof useHouseholdSettings>['data']>
const notifyFailure = (title: string) => (e: Error) => toast.error(e, title)
const intIn = (v: number | null, min: number, max: number): v is number => v != null && Number.isInteger(v) && v >= min && v <= max
const TIME_ZONES: string[] = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
export function useHouseholdForm(saved: HouseholdRow) {
  const [horizon, setHorizon] = useState<number | null>(saved.horizon_days)
  const [expiring, setExpiring] = useState<number | null>(saved.expiring_days)
  const [reminder, setReminder] = useState<number | null>(saved.expiry_reminder_days)
  const [zone, setZone] = useState<string | null>(saved.timezone)
  const save = useCommand(updateHousehold, { onError: notifyFailure('Could not save') })
  const valid = intIn(horizon, 1, 14) && intIn(expiring, 0, 60) && intIn(reminder, 0, 14) && !!zone
  const changed = horizon !== saved.horizon_days || expiring !== saved.expiring_days || reminder !== saved.expiry_reminder_days || zone !== saved.timezone
  const span = valid && horizon !== null
    ? `today${horizon === 1 ? ' only' : ` and the next ${horizon - 1} day${horizon === 2 ? '' : 's'}`}`
    : 'today and the days after it'
  const zones = zone && !TIME_ZONES.includes(zone) ? [zone, ...TIME_ZONES] : TIME_ZONES
  const deviceZone = deviceTimeZone()
  return { horizon, setHorizon, expiring, setExpiring, reminder, setReminder, zone, setZone, save, valid, changed, span, zones, deviceZone, intIn }
}