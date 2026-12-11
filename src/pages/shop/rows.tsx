import { Checkbox } from '../../ui/index.ts'
import { visibleUnit } from '../../lib/format.ts'
export function Tick({ checked, label, onChange }: { checked: boolean; label: string; onChange: () => void }) {
  return (
    <span className="sp-tickcell">
      <Checkbox aria-label={label} checked={checked} onChange={onChange} onClick={(ev) => ev.stopPropagation()} />
    </span>
  )
}
export function RowTick({ checked = false }: { checked?: boolean }) {
  return (
    <span className="sp-box" data-checked={checked ? 'true' : undefined} aria-hidden="true">
      {checked && (
        <svg viewBox="0 0 24 24" width="60%" height="60%">
          <path d="M4 12.5 9.5 18 20 6.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
        </svg>
      )}
    </span>
  )
}
export function Figure({ figure, unit, free }: { figure?: string; unit?: string; free?: string }) {
  if (free) return <span className="sp-free">{free}</span>
  return (
    <span className="sp-figure"><b className="sp-num">{figure}</b> <span className="sp-unit">{visibleUnit(unit)}</span></span>
  )
}