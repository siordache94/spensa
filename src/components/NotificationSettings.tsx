import { Button, Group, Stack, Switch, Text } from '../ui/index.ts'
import { TimeInput } from '../ui/dates.tsx'
import { useNotificationSettings } from './useNotificationSettings.ts'
import { isTime } from '../lib/pushState.ts'
import { ShareIcon } from './NotifyPrompt.tsx'
export default function NotificationSettings() {
  const { pushConfigured: configured, status, subscribed, save, install, turnOn, turnOff, test, time, setTime, p, on, shownTime, patch } = useNotificationSettings()
  if (!configured) return null
  return (
    <Stack gap="md" className="sp-section">
      <h2 className="sp-lhead">Notifications</h2>
      {status === 'install-ios' && (
        <Text size="sm">Install Spensa to get notifications: tap Share <ShareIcon />, then Add to Home Screen, and open Spensa from there.</Text>
      )}
      {status === 'unsupported' && <Text size="sm" c="dimmed">This browser cannot show notifications from Spensa.</Text>}
      {status === 'blocked' && <Text size="sm" c="dimmed">Notifications are blocked for Spensa. Allow them in your browser or phone settings, then come back.</Text>}
      {status === 'available' && (
        <Group justify="space-between" wrap="nowrap">
          <Text size="sm">{on ? 'This device gets notifications.' : 'This device does not get notifications.'}</Text>
          {on
            ? <Button variant="default" size="sm" loading={turnOff.isPending} onClick={() => turnOff.mutate()}>Turn off</Button>
            : <Button size="sm" loading={turnOn.isPending} disabled={subscribed.isPending} onClick={turnOn.turnOn}>Turn on</Button>}
        </Group>
      )}
      {install && <Button variant="default" size="sm" onClick={() => void install()}>Install app</Button>}
      {(status === 'available' || status === 'blocked') && p && (
        <>
          <Switch
            label="List changes"
            description="When your partner adds or removes things on the shopping list. Changes within 30 seconds arrive as one message."
            checked={p.list_changes}
            disabled={save.isPending}
            onChange={(e) => patch({ list_changes: e.currentTarget.checked })}
          />
          <Switch
            label="Meal check-ins"
            description="A silent message about 30 minutes after a slot ends, when a meal could not be covered by the pantry: was it cooked as planned? Slot times are under Meal end times."
            checked={p.meal_checkins}
            disabled={save.isPending}
            onChange={(e) => patch({ meal_checkins: e.currentTarget.checked })}
          />
          <Switch
            label="Expiry reminder"
            description="One message a day listing food that expires soon, if any. How soon is set under Household."
            checked={p.expiry_time !== null}
            disabled={save.isPending}
            onChange={(e) => patch({ expiry_time: e.currentTarget.checked ? shownTime : null })}
          />
          {p.expiry_time !== null && (
            <TimeInput
              label="Remind me at"
              description="Household time. Off above stops the reminder."
              value={shownTime}
              disabled={save.isPending}
              onChange={(e) => {
                const v = e.currentTarget.value
                setTime(v)
                if (isTime(v) && v !== p.expiry_time) patch({ expiry_time: v })
              }}
              onBlur={() => setTime(null)}
              error={time !== null && !isTime(time) ? 'Pick a time' : undefined}
              w={160}
            />
          )}
        </>
      )}
      {status === 'available' && on && (
        <Button variant="default" loading={test.isPending} onClick={() => test.mutate()}>
          Send me a test notification
        </Button>
      )}
    </Stack>
  )
}