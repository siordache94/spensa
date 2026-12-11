import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ErrorState } from '../components/ErrorState.tsx'
import { Loading } from '../components/Loading.tsx'
import { UndoToast } from '../components/UndoToast.tsx'
import { usePantryState } from '../lib/api/pantry.ts'
import { useApi } from '../lib/api/context.tsx'
import { addShoppingItem, clearCheckedItems, refreshShop, useShoppingItems } from '../lib/api/shop.ts'
import { useCommand } from '../lib/api/command.ts'
import { SHOP_SCOPE } from '../lib/shopMutations.ts'
import { useWaitingShopMutations } from '../lib/offlineQueue.ts'
import { useMembers } from '../lib/api/household.ts'
import { finishBlock, useOnline } from '../lib/useOnline.ts'
import { BuyModal } from './shop/BuyModal.tsx'
import { Setup } from './shop/Setup.tsx'
import { FinishDialog } from './shop/FinishDialog.tsx'
import { ShopBody } from './shop/ShopBody.tsx'
import { useShopView } from './shop/useShopView.ts'
import { usePartnerSync, usePartnerEntryKeys } from './shop/usePartnerSync.ts'
import { useShopTicks, withIds, showError } from './shop/useShopTicks.tsx'
import { useFinishSnapshot } from './shop/useFinishSnapshot.ts'
import type { ShopBuy, ShopMeal } from './shop/types.ts'
export default function ShopPage() {
  const queryClient = useQueryClient()
  const api = useApi()
  const pantry = usePantryState()
  const { events, domainIngredients, ingredients, today } = pantry
  const members = useMembers()
  const waiting = useWaitingShopMutations()
  const items = useShoppingItems()
  const online = useOnline()
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [buying, setBuying] = useState<ShopBuy | null>(null)
  const { me, now, keysRef } = usePartnerSync({ api, queryClient, members, pantry, items })
  const ticks = useShopTicks()
  const { acked, tasted, undo, setUndo, buy, tickRow, tapCart, acknowledge, runUntick } = ticks
  const finishState = useFinishSnapshot({
    queryClient,
    pantry,
    online,
    resetTripExtra: () => { ticks.setTasted([]); ticks.setUndo(null) },
    onFinishSuccess: () => setEditing(false),
  })
  const { snapshotOpen, saved, notCooked, setNotCooked, conflict, unread, setSkip, snapshot, openSnapshot, closeSnapshot, saveSnapshot } = finishState
  const horizon = pantry.household?.horizon_days ?? 7
  const { range, tripMeals, view, alsoBought } = useShopView({
    today,
    horizon,
    meals: pantry.meals,
    events,
    domainIngredients,
    ingredients,
    items: items.data,
    batchAuthors: pantry.batchAuthors,
    me,
    acked,
    tasted,
  })
  const names = (ingredients ?? []).map((i) => i.name)
  const clearChecked = useCommand(clearCheckedItems, { scope: SHOP_SCOPE, onError: showError })
  const addItem = useCommand(addShoppingItem, { scope: SHOP_SCOPE, onSuccess: () => setText(''), onError: showError })
  const { groups, entries, cart, partnerLast, checkedTextCount } = view
  usePartnerEntryKeys(keysRef, entries)
  const failure = pantry.error ?? items.error
  const hasData = pantry.events !== undefined && items.data !== undefined
  const retry = () => { void refreshShop(queryClient) }
  if (failure && !hasData) return <ErrorState title="Couldn't load your list" onRetry={retry} retrying={pantry.isFetching || items.isFetching} />
  if (pantry.isPending || items.isPending || !today) return <Loading label="Loading list" />
  function submitItem(e: FormEvent) {
    e.preventDefault()
    const value = text.trim()
    if (!value) return
    const match = (ingredients ?? []).find((i) => i.name.toLowerCase() === value.toLowerCase())
    addItem.mutate(match ? { ingredient_id: match.id } : { text: value })
  }
  if (editing || !range) {
    return (
      <Setup
        meals={(pantry.meals ?? []) as ShopMeal[]}
        slots={pantry.household?.slots ?? []}
        today={today}
        horizon={horizon}
        onSkip={(id, skip) => setSkip.mutate({ mealId: id, skip })}
        onDone={() => setEditing(false)}
      />
    )
  }
  const finish = finishBlock({ online, waiting })
  return (
    <div className="sp-shop">
      <ShopBody
        tripMeals={tripMeals}
        failure={failure}
        retrying={pantry.isFetching || items.isFetching}
        onRetry={retry}
        text={text}
        setText={setText}
        names={names}
        addPending={addItem.isPending}
        onSubmitItem={submitItem}
        entries={entries}
        groups={groups}
        onTick={tickRow}
        onEdit={(b) => setBuying(b)}
        cart={cart}
        checkedTextCount={checkedTextCount}
        clearing={clearChecked.isPending}
        onClearChecked={() => clearChecked.mutate({ ids: (items.data ?? []).filter((i) => i.checked).map((i) => i.id) })}
        alsoBought={alsoBought}
        now={now}
        onAcknowledge={(c) => acknowledge(c.id, c.key)}
        onTap={tapCart}
        finish={finish}
        waiting={waiting}
        eventsReady={!!events}
        onEditTrip={() => setEditing(true)}
        onOpenSnapshot={openSnapshot}
        partnerLast={partnerLast}
      />
      {undo && (
        <UndoToast
          key={undo.id}
          message={undo.message}
          onUndo={() => { runUntick(undo.untick); setUndo(null) }}
          onExpire={() => setUndo(null)}
        />
      )}
      {buying && (
        <BuyModal
          key={buying.shoppingItemId ?? buying.ingredientId}
          buy={buying}
          pending={buy.isPending && !buy.isPaused}
          paused={buy.isPaused}
          onBuy={(b) => buy.mutateAsync(withIds(b))}
          onClose={() => setBuying(null)}
        />
      )}
      <FinishDialog
        opened={snapshotOpen}
        saved={saved}
        pending={snapshot.isPending}
        onClose={closeSnapshot}
        entriesCount={entries.length}
        conflict={conflict}
        unread={unread}
        notCooked={notCooked}
        onNotCooked={setNotCooked}
        finish={finish}
        saveDisabled={conflict && (pantry.isFetching || unread.isFetching)}
        onSave={saveSnapshot}
      />
    </div>
  )
}