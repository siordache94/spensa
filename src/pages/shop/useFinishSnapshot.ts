import { useEffect, useRef, useState } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import { useCommand } from '../../lib/api/command.ts'
import { keys } from '../../lib/api/keys.ts'
import { setMealSkipShopping } from '../../lib/api/shop.ts'
import { finishShopping, isVersionConflict, useUnreadCheckins } from '../../lib/api/checkins.ts'
import { SHOP_SCOPE } from '../../lib/shopMutations.ts'
import { useOverlay } from '../../lib/navigation.ts'
import { snapshotPlan } from '../../domain/shoppingView.ts'
import type { usePantryState } from '../../lib/api/pantry.ts'
import { showError } from './useShopTicks.tsx'
import type { ShopMeal } from './types.ts'
export function useFinishSnapshot({
  queryClient,
  pantry,
  online,
  resetTripExtra,
  onFinishSuccess,
}: {
  queryClient: QueryClient
  pantry: ReturnType<typeof usePantryState>
  online: boolean
  resetTripExtra: () => void
  onFinishSuccess: () => void
}) {
  const { events, today, remaining } = pantry
  const [snapshotOpen, setSnapshotOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  const [notCooked, setNotCooked] = useState<Set<string>>(() => new Set())
  const [conflict, setConflict] = useState(false)
  const unread = useUnreadCheckins()
  const snapshotPendingRef = useRef(false)
  const snapshotOverlay = useOverlay(() => {
    if (snapshotPendingRef.current) return 'stayed'
    setSnapshotOpen(false)
    return 'closed'
  }, snapshotOpen)
  const setSkip = useCommand(setMealSkipShopping, {
    scope: SHOP_SCOPE,
    onMutate: ({ mealId, skip }) => {
      queryClient.setQueryData<{ meals: ShopMeal[] }>(keys.pantry.all(), (d) => d && { ...d, meals: d.meals.map((m) => (m.id === mealId ? { ...m, skip_shopping: skip } : m)) })
    },
    onError: showError,
  })
  const snapshot = useCommand(finishShopping, {
    scope: SHOP_SCOPE,
    onSuccess: () => {
      resetTrip()
      onFinishSuccess()
      setConflict(false)
      setSaved(true)
    },
    onError: (e) => {
      if (isVersionConflict(e)) setConflict(true)
      else showError(e)
    },
  })
  useEffect(() => { snapshotPendingRef.current = snapshot.isPending }, [snapshot.isPending])
  function resetTrip() {
    setNotCooked(new Set())
    resetTripExtra()
  }
  function openSnapshot() {
    resetTrip()
    setConflict(false)
    setSaved(false)
    setSnapshotOpen(true)
  }
  function closeSnapshot() {
    if (snapshot.isPending) return
    snapshotOverlay.close()
    setSnapshotOpen(false)
  }
  function saveSnapshot() {
    if (snapshot.isPending) return
    if (!online) return
    if (!events || !today || !remaining) return showError(new Error('Still loading, try again.'))
    const { answers, batches } = snapshotPlan({ events, today, remaining, unreadMealIds: unread.items.map((u) => u.mealId), notCooked })
    snapshot.mutate({ onDate: today, batches, answers, expectedAt: pantry.version ?? null })
  }
  return { snapshotOpen, setSnapshotOpen, saved, setSaved, notCooked, setNotCooked, conflict, setConflict, unread, setSkip, snapshot, resetTrip, openSnapshot, closeSnapshot, saveSnapshot }
}