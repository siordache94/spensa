import { createContext, forwardRef, useContext, useId, useState, type ChangeEvent, type ComponentPropsWithoutRef, type MouseEvent, type ReactNode } from 'react'
import { CheckIcon, ChevronDownIcon, EyeIcon, EyeOffIcon, XIcon } from 'lucide-react'
import { Checkbox as CheckboxPrimitive } from '@/components/ui/checkbox'
import { Switch as SwitchPrimitive } from '@/components/ui/switch'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { cn } from '@/lib/utils'
import { styleProps, type StyleProps } from './style.ts'
import { rest } from './primitives.tsx'
type FieldProps = StyleProps & {
  label?: ReactNode
  description?: ReactNode
  error?: ReactNode
  className?: string
}
export const InputWrapperContext = createContext<{ inputId: string; describedBy?: string }>({ inputId: 'sp-input' })
function Field({ label, description, error, className, children, style, ...props }: FieldProps & { children: ReactNode }) {
  const id = useId()
  const hintId = `${id}-hint`
  const describedBy = description !== undefined || error !== undefined ? hintId : undefined
  return (
    <div className={cn('sp-ui-field', className)} style={styleProps({ ...props, style })}>
      {label !== undefined && <label className="sp-ui-label" htmlFor={id}>{label}</label>}
      {description !== undefined && <span className="sp-ui-description" id={hintId}>{description}</span>}
      <InputWrapperContext.Provider value={{ inputId: id, describedBy }}>{children}</InputWrapperContext.Provider>
      {error !== undefined && <span className="sp-ui-error" id={hintId} role="alert">{error}</span>}
    </div>
  )
}
type InputBaseProps = Omit<ComponentPropsWithoutRef<'input'>, 'size'> & StyleProps & { size?: string }
const InputBase = forwardRef<HTMLInputElement, InputBaseProps>(function InputBase({ className, style, size: _size, ...props }, ref) {
  const wrapper = useContext(InputWrapperContext)
  return <input ref={ref} id={wrapper.inputId} aria-describedby={wrapper.describedBy} className={cn('sp-ui-input', className)} style={styleProps({ ...props, style })} {...rest(props)} />
})
export const Input = Object.assign(InputBase, { Wrapper: Field })
type TextFieldProps = InputBaseProps & FieldProps & { type?: string }
export function TextInput({ label, description, error, className, style, ...props }: TextFieldProps) {
  return <Field label={label} description={description} error={error} className={className} style={style}><Input {...props} /></Field>
}
export function PasswordInput({ label, description, error, className, style, ...props }: TextFieldProps) {
  const [visible, setVisible] = useState(false)
  return (
    <Field label={label} description={description} error={error} className={className} style={style}>
      <div className="sp-ui-input-wrap">
        <Input type={visible ? 'text' : 'password'} {...props} />
        <button type="button" className="sp-ui-input-action" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOffIcon size={18} aria-hidden /> : <EyeIcon size={18} aria-hidden />}
        </button>
      </div>
    </Field>
  )
}
type TextareaProps = Omit<ComponentPropsWithoutRef<'textarea'>, 'size'> & FieldProps & { minRows?: number; autosize?: boolean }
export function Textarea({ label, description, error, className, style, minRows, autosize, ...props }: TextareaProps) {
  const wrapper = useContext(InputWrapperContext)
  return (
    <Field label={label} description={description} error={error} className={className} style={style}>
      <textarea id={wrapper.inputId} aria-describedby={wrapper.describedBy} rows={autosize ? minRows ?? 2 : undefined} className={cn('sp-ui-input sp-ui-textarea', className)} style={styleProps({ ...props, style })} {...rest(props)} />
    </Field>
  )
}
type Option = string | { value: string; label: string; disabled?: boolean }
const labelOf = (item: Option) => (typeof item === 'string' ? item : item.label)
const valueOf = (item: Option) => (typeof item === 'string' ? item : item.value)
export function Autocomplete({ label, description, error, data = [], className, style, onChange, ...props }: Omit<TextFieldProps, 'onChange'> & {
  data?: Option[]; onChange?: (value: string) => void
}) {
  const listId = useId()
  return (
    <Field label={label} description={description} error={error} className={className} style={style}>
      <Input list={listId} {...props} onChange={(e) => onChange?.(e.currentTarget.value)} />
      <datalist id={listId}>{data.map((item) => <option key={valueOf(item)} value={valueOf(item)} />)}</datalist>
    </Field>
  )
}
type SelectProps = FieldProps & {
  data?: Option[]
  value?: string | null
  onChange?: (value: string | null) => void
  placeholder?: string
  searchable?: boolean
  clearable?: boolean
  nothingFoundMessage?: string
  searchValue?: string
  onSearchChange?: (value: string) => void
  styles?: unknown
  comboboxProps?: unknown
  'aria-label'?: string
}
export function Select({ label, description, error, data = [], value, onChange, placeholder = 'Pick one', searchable, clearable, nothingFoundMessage = 'Nothing found', searchValue, onSearchChange, className, style, 'aria-label': ariaLabel }: SelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const text = searchValue ?? query
  const setText = (next: string) => { setQuery(next); onSearchChange?.(next) }
  const selected = data.find((item) => valueOf(item) === value)
  const visible = data.filter((item) => labelOf(item).toLowerCase().includes(text.toLowerCase()))
  const triggerId = useId()
  return (
    <Field label={label} description={description} error={error} className={className} style={style}>
      <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) setText('') }}>
        <PopoverTrigger asChild>
          <button type="button" id={triggerId} aria-label={ariaLabel} className="sp-ui-select-trigger" data-empty={value ? undefined : ''}>
            <span>{selected ? labelOf(selected) : placeholder}</span>
            <ChevronDownIcon size={16} aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="sp-ui-select-popover">
          <Command shouldFilter={false}>
            {searchable !== false && <CommandInput value={text} onValueChange={setText} placeholder="Search" />}
            <CommandList>
              <CommandEmpty>{nothingFoundMessage}</CommandEmpty>
              <CommandGroup>
                {visible.map((item) => (
                  <CommandItem key={valueOf(item)} value={valueOf(item)} onSelect={() => { onChange?.(valueOf(item)); setOpen(false) }}>
                    <span>{labelOf(item)}</span>
                    {value === valueOf(item) && <CheckIcon size={14} className="ml-auto" aria-hidden />}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {clearable && value != null && (
        <button type="button" className="sp-ui-clear" onClick={() => onChange?.(null)}>Clear</button>
      )}
    </Field>
  )
}
export function TagsInput({ label, description, error, value = [], onChange, placeholder, clearable, className, style }: FieldProps & {
  value?: string[]; onChange?: (value: string[]) => void; placeholder?: string; clearable?: boolean
}) {
  const [draft, setDraft] = useState('')
  const add = () => {
    const tag = draft.trim()
    if (!tag || value.includes(tag)) return
    onChange?.([...value, tag])
    setDraft('')
  }
  return (
    <Field label={label} description={description} error={error} className={className} style={style}>
      <div className="sp-ui-tags">
        {value.map((tag) => (
          <span className="sp-ui-tag" key={tag}>{tag}
            <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange?.(value.filter((t) => t !== tag))}>
              <XIcon size={12} aria-hidden />
            </button>
          </span>
        ))}
        <input
          className="sp-ui-tag-input"
          value={draft}
          placeholder={placeholder}
          aria-label={label === undefined ? undefined : String(label)}
          onChange={(e) => setDraft(e.currentTarget.value)}
          onBlur={add}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); add() }
            if (e.key === 'Backspace' && draft === '' && value.length) onChange?.(value.slice(0, -1))
          }}
        />
      </div>
      {clearable && value.length > 0 && <button type="button" className="sp-ui-clear" onClick={() => onChange?.([])}>Clear</button>}
    </Field>
  )
}
type SegmentedProps = FieldProps & {
  data?: Option[]
  value?: string
  onChange?: (value: string) => void
  fullWidth?: boolean
  orientation?: string
  disabled?: boolean
  size?: string
  'aria-label'?: string
}
export function SegmentedControl({ data = [], value, onChange, fullWidth, orientation, disabled, size, label, description, error, className, style, 'aria-label': ariaLabel }: SegmentedProps) {
  return (
    <Field label={label} description={description} error={error} className={className} style={style}>
      <div className="sp-ui-segmented" data-orientation={orientation} data-size={size} data-full={fullWidth ? '' : undefined} role="group" aria-label={ariaLabel}>
        {data.map((item) => (
          <button
            key={valueOf(item)}
            type="button"
            className="sp-ui-segment"
            data-active={value === valueOf(item) ? '' : undefined}
            disabled={disabled || (typeof item !== 'string' && item.disabled)}
            aria-pressed={value === valueOf(item)}
            onClick={() => onChange?.(valueOf(item))}
          >
            {labelOf(item)}
          </button>
        ))}
      </div>
    </Field>
  )
}
function eventFrom(checked: boolean): ChangeEvent<HTMLInputElement> {
  return { currentTarget: { checked } } as ChangeEvent<HTMLInputElement>
}
type CheckboxProps = StyleProps & {
  checked?: boolean
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void
  onClick?: (event: MouseEvent) => void
  'aria-label'?: string
  className?: string
}
export function Checkbox({ checked, onChange, className, ...props }: CheckboxProps) {
  return (
    <CheckboxPrimitive
      checked={checked}
      onCheckedChange={(next) => onChange?.(eventFrom(next === true))}
      className={cn('sp-ui-checkbox', className)}
      style={styleProps(props)}
      {...rest(props)}
    />
  )
}
export function Switch({ label, description, checked, onChange, disabled, radius: _radius, className, style, ...props }: FieldProps & {
  checked?: boolean; disabled?: boolean; radius?: number; onChange?: (event: ChangeEvent<HTMLInputElement>) => void
}) {
  return (
    <div className={cn('sp-ui-switch-field', className)} style={styleProps({ ...props, style })}>
      <SwitchPrimitive checked={checked} disabled={disabled} onCheckedChange={(next) => onChange?.(eventFrom(next === true))} aria-label={typeof label === 'string' ? label : undefined} />
      {(label !== undefined || description !== undefined) && (
        <div className="sp-ui-switch-copy">
          {label !== undefined && <span className="sp-ui-label">{label}</span>}
          {description !== undefined && <span className="sp-ui-description">{description}</span>}
        </div>
      )}
    </div>
  )
}
const RadioContext = createContext<{ value?: string; onChange?: (value: string) => void }>({})
function RadioGroup({ value, onChange, children, 'aria-label': ariaLabel }: { value?: string; onChange?: (value: string) => void; children: ReactNode; 'aria-label'?: string }) {
  return <RadioContext.Provider value={{ value, onChange }}><div role="radiogroup" aria-label={ariaLabel}>{children}</div></RadioContext.Provider>
}
function RadioOption({ value, label, size }: { value: string; label: ReactNode; size?: string }) {
  const group = useContext(RadioContext)
  const active = group.value === value
  return (
    <button type="button" role="radio" aria-checked={active} data-size={size} className="sp-ui-radio" onClick={() => group.onChange?.(value)}>
      <span className="sp-ui-radio-dot" data-active={active ? '' : undefined} />
      {label}
    </button>
  )
}
export const Radio = Object.assign(RadioOption, { Group: RadioGroup })