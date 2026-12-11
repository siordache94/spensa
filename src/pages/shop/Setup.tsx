import { Button } from '../../ui/index.ts'
import { formatDay } from '../../lib/format.ts'
import { tripRange } from '../../lib/trip.ts'
import type { Day } from '../../domain/replay.ts'
import { Tick } from './rows.tsx'
import type { ShopMeal } from './types.ts'
export function Setup({ meals, slots, today, horizon, onSkip, onDone }: {
  meals: ShopMeal[]
  slots: string[]
  today: Day
  horizon: number
  onSkip: (id: string, skip: boolean) => void
  onDone: () => void
}) {
  const { from, to } = tripRange(today, horizon)
  const rank = (slot: string) => { const i = slots.indexOf(slot); return i < 0 ? slots.length : i }
  const shown = meals
    .filter((m) => m.date >= from && m.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date) || rank(a.slot) - rank(b.slot) || a.position - b.position)
  const days = [...new Set(shown.map((m) => m.date))]
  const count = shown.filter((m) => !m.skip_shopping).length
  const span = `${horizon} ${horizon === 1 ? 'day' : 'days'}`
  return (
    <div className="sp-shop">
      <div className="sp-titlerow sp-page-heading"><h1 className="sp-title">Plan this trip</h1></div>
      <p className="sp-note">
        The next {span} (change it in Settings). Untick a meal to leave it off the list; it is still planned and eaten.
        Staples below minimum stock and extras are always on the list.
      </p>
      {shown.length === 0 && <p className="sp-empty">Nothing is planned for the next {span}. You can still shop for staples and extras.</p>}
      {days.map((d) => (
        <div key={d}>
          <div className="sp-band sp-day"><span>{formatDay(d, { weekday: 'short', day: 'numeric', month: 'short' })}</span></div>
          {shown.filter((m) => m.date === d).map((m) => (
            <label key={m.id} className="sp-meal">
              <Tick checked={!m.skip_shopping} label={`${m.slot} ${m.recipes?.name ?? 'meal'}`} onChange={() => onSkip(m.id, !m.skip_shopping)} />
              <span className="sp-slot">{m.slot}</span>
              <span className="sp-name">{m.recipes?.name ?? 'No recipe'} <b>× {m.portions}</b></span>
            </label>
          ))}
        </div>
      ))}
      <div className="sp-dock">
        <Button className="sp-dock-btn" size="lg" fullWidth onClick={onDone}>
          Done · {count} {count === 1 ? 'meal' : 'meals'}
        </Button>
      </div>
    </div>
  )
}