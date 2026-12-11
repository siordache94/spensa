import { relativeTime } from '../../lib/trip.ts'
import type { ShoppingView } from '../../domain/shoppingView.ts'
export function TripDock({ entriesCount, cart, partnerLast, waiting, now }: {
  entriesCount: number
  cart: ShoppingView['cart']
  partnerLast: ShoppingView['partnerLast']
  waiting: number
  now: number
}) {
  return (
    <div className="sp-dock">
      <div className="sp-pass" role="group" aria-label="Trip status">
        <div className="sp-seg-cell"><b>Left</b><span>{entriesCount}</span></div>
        <div className="sp-seg-cell"><b>In cart</b><span>{cart.length}</span></div>
        <div className="sp-seg-cell sp-partner">
          <b>Partner</b>
          {partnerLast ? (
            <span><span className="sp-pname sp-cue">{partnerLast.name}</span> <small>{relativeTime(partnerLast.addedAt, now)}</small></span>
          ) : (
            <span>—</span>
          )}
        </div>
        <div className="sp-seg-cell"><b>Queue</b><span>{waiting === 0 ? <span style={{ fontSize: 15 }}>synced</span> : waiting}</span></div>
      </div>
    </div>
  )
}