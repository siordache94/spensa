import { formatDay, formatQuantity, visibleUnit } from '../../lib/format.ts'
import { hint } from './hint.ts'
import { total } from './lines.ts'
import type { Day } from '../../domain/replay.ts'
import type { Ingredient, Line } from './types.ts'
export function ReadRow({ ingredient, lines, day, expiringDays, onOpen }: {
  ingredient: Ingredient
  lines: Line[]
  day: Day
  expiringDays: number
  onOpen: () => void
}) {
  const rows = lines.map((l) => ({ l, h: l.expiry ? hint(l.expiry, day, expiringDays) : null }))
  const detailed = lines.length > 1 || lines.some((l) => l.expiry)
  const unit = visibleUnit(ingredient.unit)
  return (
    <button
      type="button"
      className="sp-inv-read"
      onClick={onOpen}
    >
      <span className="sp-inv-rname">
        {ingredient.name}
        {detailed && rows.map(({ l, h }) => (
          <span key={l.key} className="sp-inv-sub">
            {formatQuantity(l.qty ?? 0, ingredient.unit)}{l.expiry && ` · expires ${formatDay(l.expiry)}`}
            {h && <span className="sp-inv-hint" data-expired={h.expired ? '' : undefined}>{h.text}</span>}
          </span>
        ))}
      </span>
      <span className="sp-inv-amt">{total(lines)}<small>{unit}</small></span>
    </button>
  )
}