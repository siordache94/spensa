import type { FormEvent } from 'react'
import { Autocomplete, Button, Group } from '../../ui/index.ts'
import { ErrorState } from '../../components/ErrorState.tsx'
import { dayName } from './format.ts'
import { AisleList } from './AisleList.tsx'
import { CartList } from './CartList.tsx'
import { TripDock } from './TripDock.tsx'
import type { ShoppingView } from '../../domain/shoppingView.ts'
import type { Day } from '../../domain/replay.ts'
import type { finishBlock } from '../../lib/useOnline.ts'
type Finish = ReturnType<typeof finishBlock>
export function ShopBody({
  tripMeals, failure, retrying, onRetry, text, setText, names, addPending, onSubmitItem,
  entries, groups, onTick, onEdit, cart, checkedTextCount, clearing, onClearChecked,
  alsoBought, now, onAcknowledge, onTap, finish, waiting, eventsReady, onEditTrip, onOpenSnapshot,
  partnerLast,
}: {
  tripMeals: Day[]
  failure: unknown
  retrying: boolean
  onRetry: () => void
  text: string
  setText: (v: string) => void
  names: string[]
  addPending: boolean
  onSubmitItem: (e: FormEvent) => void
  entries: ShoppingView['entries']
  groups: ShoppingView['groups']
  onTick: Parameters<typeof AisleList>[0]['onTick']
  onEdit: Parameters<typeof AisleList>[0]['onEdit']
  cart: ShoppingView['cart']
  checkedTextCount: ShoppingView['checkedTextCount']
  clearing: boolean
  onClearChecked: () => void
  alsoBought: Set<string>
  now: number
  onAcknowledge: Parameters<typeof CartList>[0]['onAcknowledge']
  onTap: Parameters<typeof CartList>[0]['onTap']
  finish: Finish
  waiting: number
  eventsReady: boolean
  onEditTrip: () => void
  onOpenSnapshot: () => void
  partnerLast: ShoppingView['partnerLast']
}) {
  const summary = tripMeals.length === 0
    ? 'Staples and extras only'
    : `${tripMeals[0] === tripMeals.at(-1) ? dayName(tripMeals[0]) : `${dayName(tripMeals[0])} – ${dayName(tripMeals.at(-1)!)}`} · ${tripMeals.length} ${tripMeals.length === 1 ? 'meal' : 'meals'}`
  return (
    <>
      <div className="sp-titlerow sp-page-heading">
        <h1 className="sp-title">Shopping list</h1>
        <Button variant="default" size="sm" onClick={onEditTrip}>Edit trip</Button>
      </div>
      <div className="sp-trip">{summary}</div>
      {failure && <ErrorState variant="inline" message="Can't refresh. Showing your saved list." onRetry={onRetry} retrying={retrying} />}
      <form className="sp-add" onSubmit={onSubmitItem}>
        <Group wrap="nowrap" align="flex-end">
          <Autocomplete flex={1} size="md" placeholder="Add an item" aria-label="Add an item" value={text} onChange={setText} data={names} />
          <Button type="submit" size="md" loading={addPending} disabled={text.trim() === ''}>
            Add
          </Button>
        </Group>
      </form>
      {entries.length > 0 && <div className="sp-cols" aria-hidden="true"><span>Item</span><span>Amount</span></div>}
      {entries.length === 0 && <p className="sp-empty">Nothing left to buy for this trip.</p>}
      <AisleList groups={groups} onTick={onTick} onEdit={onEdit} />
      <CartList
        cart={cart}
        checkedTextCount={checkedTextCount}
        clearing={clearing}
        onClearChecked={onClearChecked}
        alsoBought={alsoBought}
        now={now}
        onAcknowledge={onAcknowledge}
        onTap={onTap}
      />
      <div className="sp-finish">
        <Button
          size="lg"
          fullWidth
          variant={entries.length === 0 ? 'filled' : 'default'}
          disabled={!eventsReady || finish === 'waiting' || (entries.length === 0 && cart.length === 0)}
          onClick={onOpenSnapshot}
        >
          {finish === 'waiting'
            ? `Waiting for ${waiting} ${waiting === 1 ? 'change' : 'changes'} to sync`
            : 'Done shopping'}
        </Button>
      </div>
      <TripDock entriesCount={entries.length} cart={cart} partnerLast={partnerLast} waiting={waiting} now={now} />
    </>
  )
}