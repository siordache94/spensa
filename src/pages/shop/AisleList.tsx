import { ActionIcon } from '../../ui/index.ts'
import { IconPencil } from '@tabler/icons-react'
import { rowLabel } from '../../lib/shopRow.ts'
import type { BuyDraft, Entry } from '../../domain/shoppingView.ts'
import { Figure, RowTick } from './rows.tsx'
export function AisleList({ groups, onTick, onEdit }: {
  groups: [string | null, Entry[]][]
  onTick: (entry: Entry) => void
  onEdit: (buy: BuyDraft) => void
}) {
  return (
    <>
      {groups.map(([category, rows], groupIndex) => {
        const headingId = `sp-aisle-${groupIndex}`
        return (
          <section key={category ?? 'uncategorised'} className="sp-aisle" aria-labelledby={headingId}>
            <h2 id={headingId} className="sp-band"><span>{category ?? 'Other'}</span><small>{rows.length} to buy</small></h2>
            <ul className="sp-rows" role="list">
              {rows.map((e) => (
                <li key={e.key} className="sp-row">
                  <button type="button" className="sp-rowbtn" aria-label={rowLabel(e, 'buy')} onClick={() => onTick(e)}>
                    <span className="sp-tickcell"><RowTick /></span>
                    <span className="sp-name">{e.name}{e.note && <em className="sp-cue">{e.note}</em>}{e.pack && <small className="sp-packline">{e.pack}</small>}</span>
                    <Figure figure={e.figure} unit={e.unit} free={e.free} />
                  </button>
                  {e.buy ? (
                    <ActionIcon
                      className="sp-edit"
                      variant="subtle"
                      color="gray"
                      aria-label={`Change amount for ${e.name}`}
                      onClick={() => onEdit(e.buy!)}
                    >
                      <IconPencil size={20} stroke={1.75} />
                    </ActionIcon>
                  ) : <span className="sp-rowend" aria-hidden="true" />}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}