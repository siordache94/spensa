import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from '../../ui/toast.ts'
import { uuid } from '../../lib/uuid.ts'
import { undoMessage } from '../../lib/undoToast.ts'
import { BUY_KEY, ON_HAND_KEY, CHECK_KEY, UNBUY_KEY, UN_ON_HAND_KEY, UNCHECK_KEY, type Buy as BuyVars } from '../../lib/shopMutations.ts'
import type { BuyResult } from '../../lib/api/port.ts'
import { tapAction, type TapTarget } from '../../lib/shopRow.ts'
import { loadAcked, saveAcked } from '../../lib/trip.ts'
import type { CartRow, Entry, Tick, Untick } from '../../domain/shoppingView.ts'
import { AlsoBought } from './AlsoBought.tsx'
import type { ShopBuy } from './types.ts'
export const withIds = (b: ShopBuy): BuyVars => ({ ...b, batchId: uuid(), addedAt: new Date().toISOString() })
const showError = (e: Error) => toast.error(e)
export function useShopTicks() {
  const [acked, setAcked] = useState<string[]>(loadAcked)
  const [ackTimes, setAckTimes] = useState<Record<string, number>>({})
  const [tasted, setTasted] = useState<string[]>([])
  const [undo, setUndo] = useState<{ id: string; message: string; untick: Untick } | null>(null)
  const buy = useMutation<BuyResult, Error, BuyVars>({
    mutationKey: BUY_KEY,
    onSuccess: (result, b) => { if (result.alreadyPurchased) showAlsoBought(b) },
  })
  const markOnHand = useMutation<void, Error, string>({ mutationKey: ON_HAND_KEY })
  const checkText = useMutation<void, Error, string>({ mutationKey: CHECK_KEY })
  const { mutate: mutateBuy } = buy
  const unbuy = useMutation<void, Error, string>({ mutationKey: UNBUY_KEY })
  const unOnHand = useMutation<void, Error, string>({ mutationKey: UN_ON_HAND_KEY })
  const uncheck = useMutation<void, Error, string>({ mutationKey: UNCHECK_KEY })
  const { mutate: mutateOnHand } = markOnHand
  const { mutate: mutateCheck } = checkText
  function showAlsoBought(b: BuyVars) {
    const id = `also-bought-${b.batchId}`
    toast.show({
      id,
      autoClose: 12000,
      message: (
        <AlsoBought
          name={b.name}
          onKeep={() => toast.hide(id)}
          onPutBack={() => { toast.hide(id); runUntick({ kind: 'unbuy', batchId: b.batchId }) }}
        />
      ),
    })
  }
  function runTick(t: Tick): Untick {
    if (t.kind === 'buy') {
      const b = withIds(t.buy)
      mutateBuy(b)
      return { kind: 'unbuy', batchId: b.batchId }
    }
    if (t.kind === 'toTaste') { setTasted((prev) => [...prev, t.ingredientId]); mutateOnHand(t.ingredientId); return { kind: 'unOnHand', ingredientId: t.ingredientId } }
    mutateCheck(t.itemId)
    return { kind: 'uncheck', itemId: t.itemId }
  }
  function tickRow(e: Entry) {
    const untick = runTick(e.tick)
    setUndo({ id: uuid(), message: undoMessage(e.tick.kind === 'buy' ? 'buy' : e.tick.kind === 'toTaste' ? 'toTaste' : 'checkText', e.name), untick })
  }
  function runUntick(u: Untick) {
    if (u.kind === 'unbuy') unbuy.mutate(u.batchId)
    else if (u.kind === 'unOnHand') unOnHand.mutate(u.ingredientId)
    else uncheck.mutate(u.itemId)
  }
  function acknowledge(id: string, rowKey: string) {
    setAcked((a) => {
      if (a.includes(id)) return a
      const next = [...a, id]
      saveAcked(next)
      return next
    })
    setAckTimes((m) => (m[rowKey] ? m : { ...m, [rowKey]: Date.now() }))
  }
  function tapCart(c: CartRow, target: TapTarget) {
    const action = tapAction({ row: 'cart', held: c.held, target, ackedAt: ackTimes[c.key], at: Date.now() })
    if (action === 'acknowledge') acknowledge(c.id, c.key)
    else if (action === 'untick') runUntick(c.untick)
  }
  return { acked, ackTimes, tasted, setTasted, undo, setUndo, buy, runTick, runUntick, tickRow, tapCart, acknowledge }
}
export { showError }