import { useEffect, useRef, useState } from 'react'
import dayjs from 'dayjs'
import { Button, Stack } from '../../ui/index.ts'
import { DatePickerInput, type DateValue } from '../../ui/dates.tsx'
import { GuardedModal, useDirty } from '../../components/GuardedModal.tsx'
import { Stepper } from '../../components/Stepper.tsx'
import { amountStep } from '../../lib/amountStep.ts'
import { round3 } from '../../lib/format.ts'
import type { ShopBuy } from './types.ts'
const dayOf = (v: DateValue) => (v ? dayjs(v).format('YYYY-MM-DD') : null)
export function BuyModal({ buy, pending, paused, onBuy, onClose }: {
  buy: ShopBuy
  pending: boolean
  paused: boolean
  onBuy: (b: ShopBuy) => Promise<unknown>
  onClose: () => void
}) {
  const [qty, setQty] = useState<number | null>(buy.qty)
  const [expires, setExpires] = useState<DateValue>(buy.expiresOn ? dayjs(buy.expiresOn).format('YYYY-MM-DD') : null)
  const dirty = useDirty({ qty, expires })
  const qtyValue = qty
  const qtyValid = qtyValue !== null && qtyValue > 0
  const inFlight = useRef(false)
  const mounted = useRef(true)
  useEffect(() => () => { mounted.current = false }, [])
  async function submit() {
    if (inFlight.current || qtyValue === null || !(qtyValue > 0)) return
    inFlight.current = true
    try {
      await onBuy({ ...buy, qty: round3(qtyValue), expiresOn: dayOf(expires) })
      if (mounted.current) onClose()
    } catch {
      if (mounted.current) inFlight.current = false
    }
  }
  const close = () => { if (!pending) onClose() }
  return (
    <GuardedModal
      dirty={dirty}
      onClose={close}
      title={buy.name}
      closeOnClickOutside={!pending}
      closeOnEscape={!pending}
      withCloseButton={!pending}
    >
      <Stack gap="md">
        <Stepper
          label="Amount"
          size="lg"
          min={amountStep(buy.unit, 0)}
          step={amountStep(buy.unit, qty)}
          unit={buy.unit === 'count' ? undefined : buy.unit}
          value={qty}
          onChange={setQty}
          error={qty !== null && !qtyValid ? 'Must be more than 0' : undefined}
        />
        <DatePickerInput
          label="Expires"
          size="lg"
          placeholder="No expiry"
          valueFormat="D MMM YYYY"
          clearable
          value={expires}
          onChange={setExpires}
        />
        <Button size="lg" disabled={!qtyValid} loading={pending || paused} onClick={() => { void submit() }}>
          Buy
        </Button>
      </Stack>
    </GuardedModal>
  )
}