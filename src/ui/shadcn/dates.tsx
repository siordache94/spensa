import { useState, type ChangeEvent, type FocusEvent, type ReactNode } from 'react'
import dayjs from 'dayjs'
import { enGB } from 'date-fns/locale'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { IconCalendar } from '@tabler/icons-react'
import './dates.css'
export type DateValue = string | null
type DatePickerProps = {
  label?: ReactNode
  placeholder?: string
  value?: DateValue
  onChange?: (value: DateValue) => void
  clearable?: boolean
  firstDayOfWeek?: number
  valueFormat?: string
  'aria-label'?: string
  className?: string
  styles?: unknown
  size?: string
  popoverProps?: unknown
}
function toDate(value?: DateValue): Date | undefined {
  if (!value) return undefined
  const date = dayjs(value).toDate()
  return Number.isNaN(date.getTime()) ? undefined : date
}
export function ShadcnDatePickerInput({ label, placeholder, value, onChange, clearable, firstDayOfWeek = 1, valueFormat = 'D MMM YYYY', 'aria-label': ariaLabel, className }: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const selected = toDate(value)
  return (
    <div className={`sp-sh-field ${className ?? ''}`}>
      {label && <span className="sp-sh-label">{label}</span>}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" className="sp-sh-date-trigger" aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}>
            <span>{selected ? dayjs(selected).format(valueFormat) : (placeholder ?? 'Pick a date')}</span>
            <IconCalendar size={18} stroke={1.75} aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="sp-sh-popover">
          <Calendar
            mode="single"
            locale={enGB}
            weekStartsOn={firstDayOfWeek === 0 ? 0 : 1}
            selected={selected}
            defaultMonth={selected}
            onSelect={(date) => {
              onChange?.(date ? dayjs(date).format('YYYY-MM-DD') : null)
              setOpen(false)
            }}
          />
          {clearable && selected && (
            <Button type="button" variant="ghost" className="sp-sh-date-clear" onClick={() => { onChange?.(null); setOpen(false) }}>
              Clear
            </Button>
          )}
        </PopoverContent>
      </Popover>
    </div>
  )
}
type TimeInputProps = {
  label?: ReactNode
  description?: ReactNode
  value?: string
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void
  error?: ReactNode
  disabled?: boolean
  w?: number | string
  'aria-label'?: string
}
export function ShadcnTimeInput({ label, description, value, onChange, onBlur, error, disabled, w, 'aria-label': ariaLabel }: TimeInputProps) {
  return (
    <div className="sp-sh-field" style={w === undefined ? undefined : { width: w }}>
      {label && <span className="sp-sh-label">{label}</span>}
      {description && <span className="sp-sh-dim">{description}</span>}
      <Input type="time" value={value ?? ''} onChange={onChange} onBlur={onBlur} disabled={disabled} aria-label={ariaLabel} aria-invalid={error ? true : undefined} />
      {error && <span className="sp-sh-error" role="alert">{error}</span>}
    </div>
  )
}