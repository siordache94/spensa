import { useState } from 'react'
import { Button, Group, SegmentedControl, Select, Stack, TextInput } from '../ui/index.ts'
import { TimeInput } from '../ui/dates.tsx'
import { Stepper } from '../components/Stepper.tsx'
import { toast } from '../ui/toast.ts'
import { useCommand } from '../lib/api/command.ts'
import { useMyId } from '../lib/api/auth.ts'
import { saveYourName, useHouseholdSettings, useMembers } from '../lib/api/household.ts'
import { useHouseholdForm } from './useHouseholdForm.ts'
import { PrivacyAndData } from './AccountData.tsx'
import NotificationSettings from '../components/NotificationSettings.tsx'
import { useSettings, type ThemeName } from '../lib/settings.ts'
import { useSaveSlotEndTimes, useSlotEndTimes } from '../lib/api/checkins.ts'
import { isEndTime, slotLabel } from '../lib/checkin.ts'
import { initialSlotTimes, slotTimeEdit, slotTimesChanged, slotTimesPayload, slotTimesValid } from '../lib/slotTimesForm.ts'
const notifyFailure = (title: string) => (e: Error) => toast.error(e, title)
function SectionLoading({ title, error }: { title: string; error: boolean }) {
  return (
    <Stack gap="md" className="sp-section">
      <h2 className="sp-lhead">{title}</h2>
      <p className="sp-dim">{error ? 'Could not load. Check your connection and try again.' : 'Loading…'}</p>
    </Stack>
  )
}
function YourName() {
  const me = useMyId()
  const members = useMembers()
  if (!members.data || me === undefined) return <SectionLoading title="Your name" error={members.isError} />
  const saved = members.data.find((m) => m.user_id === me)?.display_name ?? ''
  return <YourNameForm key={saved} saved={saved} me={me} />
}
function YourNameForm({ saved, me }: { saved: string; me: string | null | undefined }) {
  const [value, setValue] = useState(saved)
  const save = useCommand(saveYourName, { onError: notifyFailure('Could not save') })
  const clean = value.trim()
  return (
    <form className="sp-section" onSubmit={(e) => { e.preventDefault(); if (me) save.mutate({ userId: me, displayName: clean }) }}>
      <h2 className="sp-lhead">Your name</h2>
      <Group align="flex-end" wrap="nowrap">
        <TextInput
          style={{ flex: 1 }}
          aria-label="Your name"
          description="Shown as the cook on planned meals. Shared with your household."
          maxLength={40}
          value={value}
          onChange={(e) => setValue(e.currentTarget.value)}
        />
        <Button type="submit" loading={save.isPending} disabled={!me || !clean || clean === saved}>Save</Button>
      </Group>
    </form>
  )
}
const intIn = (v: number | null, min: number, max: number): v is number => v != null && Number.isInteger(v) && v >= min && v <= max
function HouseholdSettings() {
  const household = useHouseholdSettings()
  const saved = household.data
  if (!saved) return <SectionLoading title="Household" error={household.isError} />
  return <HouseholdForm key={JSON.stringify(saved)} saved={saved} />
}
type HouseholdRow = NonNullable<ReturnType<typeof useHouseholdSettings>['data']>
function HouseholdForm({ saved }: { saved: HouseholdRow }) {
  const { horizon, setHorizon, expiring, setExpiring, reminder, setReminder, zone, setZone, save, valid, changed, span, zones, deviceZone } = useHouseholdForm(saved)
  return (
    <Stack gap="md" className="sp-section">
      <h2 className="sp-lhead">Household</h2>
      <Stack gap="xs">
        <Select
          label="Timezone"
          description="Drives today, meal end times and reminders. Shared with your household."
          searchable
          nothingFoundMessage="No such timezone"
          data={zones}
          value={zone}
          onChange={setZone}
          styles={{ input: { minHeight: 44 } }}
        />
        {deviceZone && (
          <Group>
            <Button variant="default" h={44} disabled={zone === deviceZone} onClick={() => setZone(deviceZone)}>
              Use this device's zone ({deviceZone})
            </Button>
          </Group>
        )}
      </Stack>
      <Stepper
        label="Shopping horizon"
        description={`A shopping trip covers ${span}. You can still leave meals off the trip.`}
        unit="days"
        size="lg"
        min={1}
        max={14}
        allowDecimal={false}
        value={horizon}
        onChange={setHorizon}
        error={horizon !== null && !intIn(horizon, 1, 14) ? 'Between 1 and 14' : undefined}
      />
      <Stepper
        label="Expiring soon"
        description="Batches that expire within N days show as expiring soon."
        unit="days"
        size="lg"
        min={0}
        max={60}
        allowDecimal={false}
        value={expiring}
        onChange={setExpiring}
        error={expiring !== null && !intIn(expiring, 0, 60) ? 'Between 0 and 60' : undefined}
      />
      <Stepper
        label="Expiry reminder"
        description="The daily expiry notification lists food that expires within N days (0 = today only)."
        unit="days"
        size="lg"
        min={0}
        max={14}
        allowDecimal={false}
        value={reminder}
        onChange={setReminder}
        error={reminder !== null && !intIn(reminder, 0, 14) ? 'Between 0 and 14' : undefined}
      />
      <Group justify="flex-end">
        <Button
          loading={save.isPending}
          disabled={!valid || !changed}
          onClick={() => save.mutate({ timezone: zone!, horizon_days: horizon!, expiring_days: expiring!, expiry_reminder_days: reminder! })}
        >
          Save household settings
        </Button>
      </Group>
    </Stack>
  )
}
function SlotEndTimes() {
  const q = useSlotEndTimes()
  if (!q.data) return <SectionLoading title="Meal end times" error={q.isError} />
  const { slots, endTimes } = q
  return <SlotTimesForm key={`${slots.join('|')}:${JSON.stringify(endTimes)}`} slots={slots} endTimes={endTimes} />
}
function SlotTimesForm({ slots, endTimes }: { slots: string[]; endTimes: Record<string, string> }) {
  const save = useSaveSlotEndTimes()
  const [times, setTimes] = useState<Record<string, string>>(() => initialSlotTimes(endTimes))
  const valid = slotTimesValid(slots, times)
  const changed = slotTimesChanged(slots, times, endTimes)
  return (
    <Stack gap="md" className="sp-section">
      <h2 className="sp-lhead">Meal end times</h2>
      <p className="sp-dim">When each slot ends. Shared with your household.</p>
      {slots.map((s) => (
        <TimeInput
          key={s}
          label={slotLabel(s)}
          value={times[s] ?? ''}
          error={isEndTime(times[s] ?? '') ? undefined : 'Pick a time'}
          onChange={(e) => setTimes(slotTimeEdit(e, s))}
          w={160}
        />
      ))}
      <Group justify="flex-end">
        <Button
          loading={save.isPending}
          disabled={!valid || !changed}
          onClick={() => save.mutate(slotTimesPayload(slots, times), { onError: notifyFailure('Could not save') })}
        >
          Save meal end times
        </Button>
      </Group>
    </Stack>
  )
}
export default function SettingsPage() {
  const [settings, update] = useSettings()
  return (
    <Stack className="sp-narrow">
      <h1 className="sp-title">Settings</h1>
      <YourName />
      <HouseholdSettings />
      <SlotEndTimes />
      <NotificationSettings />
      <Stack gap="md" className="sp-section">
        <h2 className="sp-lhead">Theme</h2>
        <p className="sp-dim">Theme is saved on this device only.</p>
        <SegmentedControl
          fullWidth
          aria-label="Theme"
          value={settings.themeChoice ?? 'auto'}
          onChange={(v) => update({ themeChoice: v === 'auto' ? null : (v as ThemeName) })}
          data={[{ value: 'auto', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
        />
        <p className="sp-dim">Auto follows your phone.</p>
      </Stack>
      <PrivacyAndData />
      <p className="sp-dim">Build {__BUILD__}</p>
    </Stack>
  )
}