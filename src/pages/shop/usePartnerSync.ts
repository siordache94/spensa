import { useEffect, useRef, useState } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import { toast } from '../../ui/toast.ts'
import type { useApi } from '../../lib/api/context.tsx'
import { refreshShop } from '../../lib/api/shop.ts'
import { memberLabel, type useMembers } from '../../lib/api/household.ts'
import { changeMessage, diffToBuy } from '../../lib/trip.ts'
import { resolvedKeys } from '../../domain/toBuy.ts'
import type { Entry } from '../../domain/shoppingView.ts'
import type { usePantryState } from '../../lib/api/pantry.ts'
import type { useShoppingItems } from '../../lib/api/shop.ts'
type Refs = {
  meRef: React.RefObject<string | null>
  keysRef: React.RefObject<string[]>
  resolvedRef: React.RefObject<ReadonlySet<string>>
  whoRef: React.RefObject<(id: string | null) => string>
}
export function usePartnerSync({
  api,
  queryClient,
  members,
  pantry,
  items,
}: {
  api: ReturnType<typeof useApi>
  queryClient: QueryClient
  members: ReturnType<typeof useMembers>
  pantry: ReturnType<typeof usePantryState>
  items: ReturnType<typeof useShoppingItems>
}): { me: string | null; now: number } & Refs {
  const { events, domainIngredients, today } = pantry
  const meRef = useRef<string | null>(null)
  const keysRef = useRef<string[]>([])
  const resolvedRef = useRef<ReadonlySet<string>>(new Set())
  const whoRef = useRef<(id: string | null) => string>(() => 'Your partner')
  const [me, setMe] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    whoRef.current = (id) => {
      const m = members.data?.find((x) => x.user_id === id)
      return m?.display_name ? memberLabel(m) : 'Your partner'
    }
  }, [members.data])
  useEffect(() => {
    let baseline: string[] | null = null
    let who: string | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    const flush = () => {
      const msg = baseline && changeMessage(whoRef.current(who), diffToBuy(baseline, keysRef.current, resolvedRef.current))
      baseline = null
      if (msg) toast.show({ id: 'partner-list', message: msg })
    }
    const unsubscribe = api.live.subscribeHouseholdEvents('household-events', (by) => {
      void refreshShop(queryClient)
      if (!by || by === meRef.current) return
      baseline ??= keysRef.current
      who = by
      clearTimeout(timer)
      timer = setTimeout(flush, 3000)
    })
    return () => {
      clearTimeout(timer)
      unsubscribe()
    }
  }, [queryClient, api])
  useEffect(() => {
    void api.auth.currentUserId().then((id) => { meRef.current = id; setMe(id) })
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [api])
  useEffect(() => {
    if (!events || !domainIngredients || !today) return
    resolvedRef.current = resolvedKeys({
      events,
      ingredients: domainIngredients,
      today,
      items: (items.data ?? []).map((i) => ({ id: i.id, ingredientId: i.ingredient_id, checked: i.checked, boughtBatchId: i.bought_batch_id })),
    })
  }, [events, domainIngredients, today, items.data])
  return { me, now, meRef, keysRef, resolvedRef, whoRef }
}
export function usePartnerEntryKeys(keysRef: Refs['keysRef'], entries: Entry[]) {
  useEffect(() => { keysRef.current = entries.map((e) => e.key) }, [entries, keysRef])
}