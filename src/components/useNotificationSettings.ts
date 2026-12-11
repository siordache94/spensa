import { useState } from 'react'
import { toast } from '../ui/toast.ts'
import { useCommand } from '../lib/api/command.ts'
import { disableNotifications, savePushPrefs, sendTestNotification, useDeviceSubscribed, usePushPrefs, useTurnOnNotifications } from '../lib/api/push.ts'
import { pushConfigured, useInstallApp, usePushStatus } from '../lib/push.ts'
const fail = (title: string) => (e: Error) => toast.error(e, title)
export function useNotificationSettings() {
  const status = usePushStatus()
  const subscribed = useDeviceSubscribed()
  const prefs = usePushPrefs()
  const save = useCommand(savePushPrefs, { onError: fail('Could not save') })
  const install = useInstallApp()
  const turnOn = useTurnOnNotifications({ onError: fail('Could not turn on notifications') })
  const turnOff = useCommand(disableNotifications, {
    onSuccess: () => toast.show({ message: 'Notifications are off on this device.' }),
    onError: fail('Could not turn off notifications'),
  })
  const test = useCommand(sendTestNotification, {
    onSuccess: () => toast.show({ message: 'Sent. It should arrive in a few seconds.' }),
    onError: fail('Test failed'),
  })
  const [time, setTime] = useState<string | null>(null)
  const p = prefs.data
  const on = subscribed.data === true
  const shownTime = time ?? p?.expiry_time ?? '09:00'
  const patch = (next: Partial<NonNullable<typeof p>>) => p && save.mutate({ ...p, ...next })
  return { pushConfigured, status, subscribed, prefs, save, install, turnOn, turnOff, test, time, setTime, p, on, shownTime, patch }
}