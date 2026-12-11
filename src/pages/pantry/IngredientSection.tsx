import type { RefObject } from 'react'
import { IconPlus, IconX } from '@tabler/icons-react'
import { ActionIcon, Button, Menu } from '../../ui/index.ts'
import { DatePickerInput } from '../../ui/dates.tsx'
import { formatDay, formatQuantity, visibleUnit } from '../../lib/format.ts'
import { Stepper } from '../../components/Stepper.tsx'
import { amountStep } from '../../lib/amountStep.ts'
import { changeSummary, type QuickAction } from '../../lib/pantryQuick.ts'
import { hint } from './hint.ts'
import { total, valid } from './lines.ts'
import type { Day } from '../../domain/replay.ts'
import type { Ingredient, Line } from './types.ts'
function ExpiryPicker({ ing, line, onPatch, className, label }: {
  ing: Ingredient
  line: Line
  onPatch: (key: string, p: Partial<Line>) => void
  className?: string
  label?: string
}) {
  return (
    <DatePickerInput
      className={className}
      label={label}
      styles={{ input: { height: 44, minHeight: 44 } }}
      aria-label={`${ing.name} expiry`}
      placeholder="No expiry"
      valueFormat="D MMM"
      firstDayOfWeek={1}
      clearable
      popoverProps={{ withinPortal: true }}
      value={line.expiry}
      onChange={(v) => onPatch(line.key, { expiry: v })}
    />
  )
}
export function IngredientSection({ ing, mine, day, expiringDays, focusKey, openKey, originByKey, newRow, onPatch, onAdd, onAct, onRemove, onToggle }: {
  ing: Ingredient
  mine: Line[]
  day: Day
  expiringDays: number
  focusKey: string | null
  openKey: string | null
  originByKey: Map<string, Line>
  newRow: RefObject<HTMLDivElement | null>
  onPatch: (key: string, p: Partial<Line>) => void
  onAdd: (i: Ingredient) => void
  onAct: (l: Line, action: QuickAction) => void
  onRemove: (l: Line, reason: 'finished' | 'discard') => void
  onToggle: (key: string | null) => void
}) {
  const unit = visibleUnit(ing.unit)
  return (
    <section aria-label={ing.name}>
      <div className="sp-inv-band">
        <span className="sp-inv-name">{ing.name}</span>
        {mine.length > 1 && <span className="sp-inv-total">{formatQuantity(total(mine), ing.unit)}</span>}
      </div>
      {mine.map((l) => {
        const gone = !!l.removed
        const h = !gone && l.expiry ? hint(l.expiry, day, expiringDays) : null
        const focused = l.key === focusKey
        if (l.batchId === null) {
          return (
            <div
              key={l.key}
              ref={focused ? newRow : undefined}
              tabIndex={focused ? -1 : undefined}
              className="sp-inv-row"
              data-kind="new"
            >
              <div className="sp-inv-amount">
                <Stepper
                  value={l.qty}
                  onChange={(v) => onPatch(l.key, { qty: v })}
                  min={0}
                  step={amountStep(ing.unit, l.qty)}
                  allowDecimal={ing.unit !== 'count'}
                  unit={unit || undefined}
                  aria-label={`${ing.name} amount`}
                  error={valid(l) ? undefined : ' '}
                />
              </div>
              <ExpiryPicker ing={ing} line={l} onPatch={onPatch} className="sp-inv-date" />
              <ActionIcon
                className="sp-inv-remove"
                variant="subtle"
                color="gray"
                size={44}
                aria-label={`Remove ${ing.name} line`}
                onClick={() => onRemove(l, 'discard')}
              >
                <IconX size={20} />
              </ActionIcon>
              {h && <span className="sp-inv-hint" data-expired={h.expired ? '' : undefined}>{h.text}</span>}
            </div>
          )
        }
        const origin = originByKey.get(l.key)
        const summary = changeSummary(l, origin, ing.unit)
        const open = openKey === l.key
        const panelId = `sp-inv-actions-${l.key}`
        const now = formatQuantity(l.qty ?? 0, ing.unit)
        const label = summary
          ? l.removed
            ? `Adjust ${ing.name}, ${now}, ${l.removed === 'finished' ? 'finished' : 'threw away'}`
            : `Adjust ${ing.name}, ${formatQuantity(origin?.qty ?? 0, ing.unit)}, now ${now}`
          : `Adjust ${ing.name}, ${now}`
        return (
          <div
            key={l.key}
            ref={focused ? newRow : undefined}
            tabIndex={focused ? -1 : undefined}
            className="sp-inv-row"
            data-kind="batch"
            data-open={open ? '' : undefined}
          >
            <button
              type="button"
              className="sp-inv-summary"
              aria-label={label}
              aria-expanded={open}
              aria-controls={open ? panelId : undefined}
              onClick={() => onToggle(open ? null : l.key)}
            >
              <span className="sp-inv-sum" data-gone={gone ? '' : undefined}>{summary ?? now}</span>
              {!gone && l.expiry && <span className="sp-inv-sum-meta">expires {formatDay(l.expiry)}</span>}
            </button>
            <Menu>
              <Menu.Target>
                <ActionIcon variant="subtle" color="gray" size={44} aria-label={`Remove ${ing.name} batch`}>
                  <IconX size={20} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label className="sp-menu-note">Finished: used up · Threw away: wasted</Menu.Label>
                <Menu.Item onClick={() => onRemove(l, 'finished')}>Finished</Menu.Item>
                <Menu.Item onClick={() => onRemove(l, 'discard')}>Threw it away</Menu.Item>
              </Menu.Dropdown>
            </Menu>
            {open && (
              <div className="sp-inv-actions" id={panelId}>
                <Button
                  variant="default" size="compact-md"
                  aria-label={`Record use of ${ing.name}`}
                  onClick={() => onAct(l, 'used')}
                >
                  Used
                </Button>
                <Button
                  variant="default" size="compact-md"
                  aria-label={`Set remaining ${ing.name}`}
                  onClick={() => onAct(l, 'set')}
                >
                  Set remaining
                </Button>
                <Button
                  variant="default" size="compact-md"
                  aria-label={`Mark ${ing.name} batch finished`}
                  onClick={() => onAct(l, 'finished')}
                >
                  Finished
                </Button>
                <Button
                  variant="default" size="compact-md"
                  aria-label={`Record ${ing.name} batch thrown away`}
                  onClick={() => onAct(l, 'waste')}
                >
                  Threw away
                </Button>
                <ExpiryPicker ing={ing} line={l} onPatch={onPatch} className="sp-inv-date sp-inv-expiry" label="Expiry" />
              </div>
            )}
            {h && <span className="sp-inv-hint" data-expired={h.expired ? '' : undefined}>{h.text}</span>}
          </div>
        )
      })}
      <div className="sp-inv-more">
        <Button variant="subtle" size="compact-md" leftSection={<IconPlus size={16} />} onClick={() => onAdd(ing)}>
          Add another
        </Button>
      </div>
    </section>
  )
}