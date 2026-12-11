import { ActionIcon, Input, InputWrapperContext } from '../ui/index.ts'
import { IconMinus, IconPlus } from '@tabler/icons-react'
import { useContext, useState } from 'react'
interface StepperProps {
  value: number | null
  onChange: (v: number | null) => void
  min?: number
  max?: number
  step?: number
  unit?: string
  label?: string
  description?: string
  error?: string
  allowDecimal?: boolean
  size?: 'md' | 'lg'
  'aria-label'?: string
}
const round = (n: number) => Math.round(n * 1000) / 1000
const parse = (t: string) => (t.trim() === '' ? null : Number(t.replace(',', '.')))
const sameNumber = (a: number | null, b: number | null) => a === b || (Number.isNaN(a) && Number.isNaN(b))
export function Stepper({
  value, onChange, min, max, step = 1, unit, label, description, error, allowDecimal = true, size = 'md', 'aria-label': ariaLabel,
}: StepperProps) {
  const [typed, setTyped] = useState<string | null>(null)
  const text = typed !== null && sameNumber(parse(typed), value) ? typed : value == null ? '' : String(value)
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n))
  const commit = (n: number | null) => {
    setTyped(n == null ? '' : String(n))
    onChange(n)
  }
  const dec = () => commit(value == null || Number.isNaN(value) ? (min ?? 0) : clamp(round(value - step)))
  const inc = () => commit(value == null || Number.isNaN(value) ? clamp(min != null && min > 0 ? min : step) : clamp(round(value + step)))
  const atMin = min != null && value != null && value <= min
  const atMax = max != null && value != null && value >= max
  const px = size === 'lg' ? 52 : 44
  const name = ariaLabel ?? label ?? 'Value'
  const wrapper = useContext(InputWrapperContext)
  return (
    <Input.Wrapper label={label} description={description} error={error} style={{ width: '100%' }}>
      <div className="sp-stepper" data-size={size} data-error={error ? '' : undefined} style={{ display: 'flex', alignItems: 'stretch', gap: 8, width: '100%' }}>
        <ActionIcon
          variant="default" size={px} aria-label={`Decrease ${name}`}
          disabled={atMin}
          onClick={dec}
        >
          <IconMinus size={20} />
        </ActionIcon>
        <div className="sp-stepper-field" data-unit={unit ? '' : undefined} style={{ display: 'flex', flex: 1, minWidth: 0, alignItems: 'center', gap: 4, minHeight: px, padding: '0 10px', border: `1px solid ${error ? 'var(--destructive)' : 'var(--input)'}`, borderRadius: 8, background: 'var(--background)', color: 'var(--foreground)' }}>
          <input
            id={wrapper.inputId}
            className="sp-stepper-input"
            style={{ flex: 1, minWidth: 0, width: '100%', border: 0, background: 'transparent', color: 'inherit', font: 'inherit', fontSize: 14, textAlign: 'center', outline: 'none' }}
            inputMode={allowDecimal ? 'decimal' : 'numeric'}
            enterKeyHint="done"
            autoComplete="off"
            aria-label={name}
            aria-describedby={wrapper.describedBy}
            placeholder="–"
            aria-invalid={error ? true : undefined}
            value={text}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              const raw = e.currentTarget.value
              if (!/^-?\d*[.,]?\d*$/.test(raw)) return
              if (!allowDecimal && /[.,]/.test(raw)) return
              setTyped(raw)
              if (raw.trim() === '') return onChange(null)
              const n = Number(raw.replace(',', '.'))
              onChange(Number.isNaN(n) ? NaN : n)
            }}
          />
          {unit ? <span className="sp-stepper-unit" style={{ color: 'var(--muted-foreground)', fontSize: 13, whiteSpace: 'nowrap' }}>{unit}</span> : null}
        </div>
        <ActionIcon variant="default" size={px} aria-label={`Increase ${name}`} disabled={atMax} onClick={inc}>
          <IconPlus size={20} />
        </ActionIcon>
      </div>
    </Input.Wrapper>
  )
}