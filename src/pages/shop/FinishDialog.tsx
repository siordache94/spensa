import { Link } from 'react-router'
import type { Dispatch, SetStateAction } from 'react'
import { Button, Modal, SegmentedControl, Stack, Text } from '../../ui/index.ts'
import { slotLabel } from '../../lib/checkin.ts'
import { notBoughtLine } from '../../lib/undoToast.ts'
import { PANTRY_CHANGED_MESSAGE } from '../../lib/api/port.ts'
import type { UnreadCheckin } from '../../lib/api/checkins.ts'
import type { FinishBlock } from '../../lib/useOnline.ts'
import { dayName } from './format.ts'
export function FinishDialog({ opened, saved, pending, onClose, entriesCount, conflict, unread, notCooked, onNotCooked, finish, saveDisabled, onSave }: {
  opened: boolean
  saved: boolean
  pending: boolean
  onClose: () => void
  entriesCount: number
  conflict: boolean
  unread: { count: number; items: UnreadCheckin[]; isFetching: boolean }
  notCooked: Set<string>
  onNotCooked: Dispatch<SetStateAction<Set<string>>>
  finish: FinishBlock
  saveDisabled: boolean
  onSave: () => void
}) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={saved ? 'Pantry saved' : 'Finish this trip?'}
      closeOnClickOutside={!pending}
      closeOnEscape={!pending}
      withCloseButton={!pending}
    >
      {saved ? (
        <Stack gap="md">
          <Button component={Link} to="/pantry" size="lg">
            View pantry
          </Button>
          <Button size="lg" variant="default" onClick={onClose}>
            Close
          </Button>
        </Stack>
      ) : (
        <Stack gap="md">
          <Text size="sm">Saves what's left in your pantry today.</Text>
          <Text size="sm">Meals you haven't confirmed count as cooked as planned.</Text>
          {notBoughtLine(entriesCount) && <Text size="sm" fw={600}>{notBoughtLine(entriesCount)}</Text>}
          {conflict && (
            <Text size="sm" fw={600} c="orange.7" role="alert">
              {PANTRY_CHANGED_MESSAGE}
            </Text>
          )}
          {unread.count > 0 && (
            <Stack gap="xs">
              <Text fw={600} className="sp-label">
                {unread.count === 1 ? "1 meal wasn't confirmed" : `${unread.count} meals weren't confirmed`}
              </Text>
              {unread.items.map((u) => (
                <Stack key={u.id} gap="xs">
                  <Text size="sm">{dayName(u.date)} · {slotLabel(u.slot)} · {u.recipeName ?? 'Deleted recipe'}</Text>
                  <SegmentedControl
                    fullWidth
                    size="lg"
                    aria-label={`${slotLabel(u.slot)} ${u.recipeName ?? 'meal'}`}
                    value={notCooked.has(u.mealId) ? 'not_cooked' : 'planned'}
                    onChange={(v) => onNotCooked((prev) => {
                      const next = new Set(prev)
                      if (v === 'not_cooked') next.add(u.mealId)
                      else next.delete(u.mealId)
                      return next
                    })}
                    data={[{ value: 'planned', label: 'As planned' }, { value: 'not_cooked', label: "Didn't cook" }]}
                  />
                </Stack>
              ))}
            </Stack>
          )}
          <Button
            size="lg"
            loading={pending}
            disabled={finish !== null || saveDisabled}
            onClick={onSave}
          >
            Finish trip
          </Button>
          {finish === 'offline' && <Text size="sm" c="dimmed">You're offline. Finish when you're back online.</Text>}
          <Button size="lg" variant="default" disabled={pending} onClick={onClose}>
            Keep shopping
          </Button>
        </Stack>
      )}
    </Modal>
  )
}