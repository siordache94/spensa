import { useEffect, useRef, type RefObject } from 'react'
import { IconArrowBackUp } from '@tabler/icons-react'
import { relativeTime } from '../../lib/trip.ts'
import { ACK_DWELL_MS, rowLabel, type TapTarget } from '../../lib/shopRow.ts'
import type { CartRow } from '../../domain/shoppingView.ts'
import { Figure, RowTick } from './rows.tsx'
export function CartLine({ row, now, shared, onAcknowledge, onTap }: {
  row: CartRow
  now: number
  shared: boolean
  onAcknowledge: () => void
  onTap: (target: TapTarget) => void
}) {
  const ref = useRef<HTMLButtonElement>(null)
  useDwellAck(ref, row.held ? onAcknowledge : undefined)
  const note = row.held
    ? (row.at ? `ticked by partner · ${relativeTime(row.at, now)}` : 'ticked by partner')
    : shared ? 'partner also bought this' : undefined
  return (
    <li className={`sp-row sp-done${row.held ? ' sp-held' : ''}`}>
      <button
        ref={ref}
        type="button"
        className="sp-rowbtn"
        aria-label={rowLabel({ name: row.name, figure: row.figure, unit: row.unit, free: row.free, note }, row.held ? 'acknowledge' : 'putBack')}
        onClick={() => onTap('row')}
      >
        <span className="sp-tickcell"><RowTick checked /></span>
        <span className="sp-name">
          {row.name}
          {note && <em>{note}</em>}
        </span>
        <Figure figure={row.figure} unit={row.unit} free={row.free} />
      </button>
      {row.held ? (
        <button
          type="button"
          className="sp-putback"
          aria-label={rowLabel({ name: row.name, figure: row.figure, unit: row.unit, free: row.free }, 'putBack')}
          onClick={() => onTap('putBack')}
        >
          <IconArrowBackUp size={20} stroke={1.75} aria-hidden="true" />
        </button>
      ) : <span className="sp-rowend" aria-hidden="true" />}
    </li>
  )
}
function useDwellAck(ref: RefObject<HTMLButtonElement | null>, onAck: (() => void) | undefined) {
  const ack = useRef(onAck)
  useEffect(() => { ack.current = onAck }, [onAck])
  const enabled = onAck !== undefined
  useEffect(() => {
    const el = ref.current
    if (!enabled || !el) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const io = new IntersectionObserver(([entry]) => {
      clearTimeout(timer)
      if (entry.isIntersecting) timer = setTimeout(() => ack.current?.(), ACK_DWELL_MS)
    }, { threshold: 0.6 })
    io.observe(el)
    return () => { io.disconnect(); clearTimeout(timer) }
  }, [ref, enabled])
}