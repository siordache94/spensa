import { Button } from '../../ui/index.ts'
import type { CartRow } from '../../domain/shoppingView.ts'
import type { TapTarget } from '../../lib/shopRow.ts'
import { CartLine } from './CartLine.tsx'
export function CartList({ cart, checkedTextCount, clearing, onClearChecked, alsoBought, now, onAcknowledge, onTap }: {
  cart: readonly CartRow[]
  checkedTextCount: number
  clearing: boolean
  onClearChecked: () => void
  alsoBought: ReadonlySet<string>
  now: number
  onAcknowledge: (row: CartRow) => void
  onTap: (row: CartRow, target: TapTarget) => void
}) {
  if (cart.length === 0) return null
  return (
    <section className="sp-aisle sp-cart" aria-labelledby="sp-cart-head">
      <div className="sp-cart-head">
        <h2 id="sp-cart-head" className="sp-cart-title">In the cart · {cart.length}</h2>
        {checkedTextCount > 0 && (
          <Button variant="subtle" loading={clearing} onClick={onClearChecked}>
            Clear checked
          </Button>
        )}
      </div>
      <ul className="sp-rows" role="list">
        {cart.map((c) => (
          <CartLine
            key={c.key}
            row={c}
            now={now}
            shared={alsoBought.has(c.id)}
            onAcknowledge={() => onAcknowledge(c)}
            onTap={(target) => onTap(c, target)}
          />
        ))}
      </ul>
    </section>
  )
}