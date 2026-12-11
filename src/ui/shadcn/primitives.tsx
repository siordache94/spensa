import { createElement, forwardRef, type ComponentPropsWithoutRef, type CSSProperties, type ElementType, type ReactNode } from 'react'
import { Button as ShadcnButton, buttonVariants } from '@/components/ui/button'
import { LoaderCircleIcon, XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { controlSize, length, styleProps, type StyleProps } from './style.ts'
type Common = StyleProps & { className?: string; children?: ReactNode; role?: string; component?: ElementType }
function layoutStyle(extra: CSSProperties, props: StyleProps): CSSProperties {
  return { ...extra, ...styleProps(props) }
}
export function rest(props: object): Record<string, unknown> {
  const out: Record<string, unknown> = { ...props }
  for (const key of ['w', 'h', 'mih', 'miw', 'maw', 'p', 'px', 'py', 'pt', 'pb', 'pl', 'pr', 'm', 'mt', 'mb', 'mx', 'my', 'bg', 'c', 'ff', 'fz', 'fw', 'ta', 'flex', 'style']) delete out[key]
  return out
}
export function Center({ children, className, ...props }: Common) {
  return <div className={className} style={layoutStyle({ display: 'flex', alignItems: 'center', justifyContent: 'center' }, props)}>{children}</div>
}
const justifyMap: Record<string, string> = { 'flex-end': 'flex-end', 'flex-start': 'flex-start', 'space-between': 'space-between', 'space-around': 'space-around', center: 'center' }
export function Group({ children, className, component, gap, justify, align, wrap, grow, ...props }: Common & {
  gap?: number | string; justify?: string; align?: string; wrap?: string; grow?: boolean
}) {
  const tag = component ?? 'div'
  return createElement(tag, {
    className,
    style: layoutStyle({
      display: 'flex',
      gap: length(gap ?? 'xs'),
      justifyContent: justify ? justifyMap[justify] ?? justify : undefined,
      alignItems: align,
      flexWrap: wrap === 'nowrap' ? 'nowrap' : undefined,
      flexGrow: grow ? 1 : undefined,
    }, props),
    ...rest(props),
  }, children)
}
export function Stack({ children, className, gap, align, ...props }: Common & { gap?: number | string; align?: string }) {
  return (
    <div
      className={className}
      style={layoutStyle({ display: 'flex', flexDirection: 'column', gap: length(gap ?? 'md'), alignItems: align }, props)}
      {...rest(props)}
    >
      {children}
    </div>
  )
}
export function Text({ children, className, size, component, ...props }: Common & {
  size?: string; component?: ElementType; fw?: number | string; c?: string
}) {
  const tag = component ?? 'span'
  return createElement(tag, {
    className,
    style: layoutStyle({ fontSize: size === 'xs' ? 12 : size === 'sm' ? 14 : undefined }, props),
    ...rest(props),
  }, children)
}
export function Title({ children, className, order, ...props }: Common & { order?: number }) {
  return createElement(`h${order ?? 1}`, { className, style: styleProps(props) }, children)
}
export function Anchor({ children, className, ...props }: ComponentPropsWithoutRef<'a'>) {
  return <a className={cn('sp-ui-anchor', className)} {...props}>{children}</a>
}
export function Paper({ children, className, withBorder, ...props }: Common & { withBorder?: boolean }) {
  return <div className={cn('sp-ui-paper', withBorder && 'sp-ui-paper-border', className)} style={styleProps(props)}>{children}</div>
}
export function Divider({ label, labelPosition: _labelPosition, className, ...props }: Common & { label?: ReactNode; labelPosition?: string }) {
  if (label === undefined) return <hr className={cn('sp-ui-divider', className)} style={styleProps(props)} />
  return (
    <div className={cn('sp-ui-divider-label', className)} style={styleProps(props)} role="separator">
      <span>{label}</span>
    </div>
  )
}
type ButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'color'> & StyleProps & {
  variant?: string
  size?: string
  loading?: boolean
  fullWidth?: boolean
  component?: ElementType
  to?: string
  leftSection?: ReactNode
  rightSection?: ReactNode
  color?: string
}
const buttonVariantMap: Record<string, 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'link'> = {
  default: 'default', filled: 'default', outline: 'outline', light: 'outline',
  subtle: 'ghost', transparent: 'ghost', gray: 'ghost', red: 'destructive',
}
const ButtonBase = forwardRef<HTMLButtonElement, ButtonProps>(function Button({
  children, className, variant = 'default', size, loading, fullWidth, component, to,
  leftSection, rightSection, color, disabled, style, ...props
}, ref) {
  const classes = cn(
    buttonVariants({ variant: color === 'red' ? 'destructive' : buttonVariantMap[variant] ?? 'default', size: size === undefined ? undefined : ({ xs: 'sm', sm: 'sm', md: 'default', lg: 'lg', xl: 'lg', 'compact-sm': 'sm', 'compact-md': 'default', 'compact-lg': 'lg' } as Record<string, 'default' | 'sm' | 'lg'>)[size as string] ?? 'default' }),
    'sp-ui-button',
    fullWidth && 'w-full',
    className,
  )
  const inline = { ...styleProps({ ...props, style }) }
  const content = <>{loading && <LoaderCircleIcon className="sp-ui-spin size-4" aria-hidden />}{leftSection}{children}{rightSection}</>
  if (component) {
    return createElement(component, { className: classes, style: inline, to, 'aria-disabled': disabled || loading || undefined, ...rest(props) }, content)
  }
  return <ShadcnButton ref={ref} className={classes} style={inline} disabled={disabled || loading} {...rest(props)}>{content}</ShadcnButton>
})
function ButtonGroup({ children, className, ...props }: Common) {
  return <div className={cn('sp-ui-button-group', className)} style={styleProps(props)} {...rest(props)}>{children}</div>
}
export const Button = Object.assign(ButtonBase, { Group: ButtonGroup })
type ActionIconProps = Omit<ButtonProps, 'fullWidth' | 'leftSection' | 'rightSection' | 'size'> & { size?: number | string }
const ActionIconBase = forwardRef<HTMLButtonElement, ActionIconProps>(function ActionIcon({
  className, variant = 'subtle', size, component, to, color, disabled, children, ...props
}, ref) {
  const px = Math.max(typeof size === 'number' ? size : controlSize(size) ?? 36, 44)
  const classes = cn(buttonVariants({ variant: color === 'gray' ? 'ghost' : buttonVariantMap[variant] ?? 'ghost', size: 'icon' }), 'sp-ui-action', className)
  const inline = { width: px, height: px, minWidth: px, minHeight: px, ...styleProps(props) }
  if (component) return createElement(component, { className: classes, style: inline, to, 'aria-disabled': disabled || undefined, ...rest(props) }, children)
  return <ShadcnButton ref={ref} className={classes} style={inline} disabled={disabled} {...rest(props)}>{children}</ShadcnButton>
})
export const ActionIcon = Object.assign(ActionIconBase, {})
export function CloseButton({ 'aria-label': label = 'Close', ...props }: ActionIconProps) {
  return <ActionIcon aria-label={label} {...props}><XIcon size={16} aria-hidden /></ActionIcon>
}
export function Loader() {
  return <LoaderCircleIcon className="sp-ui-spin size-5" role="status" aria-label="Loading" />
}
export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>
}
export function Alert({ children, title, color, variant, withCloseButton, closeButtonLabel = 'Dismiss', onClose }: Common & {
  title?: ReactNode; color?: string; variant?: string; withCloseButton?: boolean; closeButtonLabel?: string; onClose?: () => void
}) {
  const tone = color === 'red' ? 'sp-ui-alert-red' : color === 'green' ? 'sp-ui-alert-green' : 'sp-ui-alert-yellow'
  return (
    <div className={cn('sp-ui-alert', tone, variant === 'light' && 'sp-ui-alert-light')} role={color === 'red' ? 'alert' : 'status'}>
      <div className="sp-ui-alert-body">{title && <strong>{title}</strong>}{children}</div>
      {withCloseButton && <CloseButton aria-label={closeButtonLabel} onClick={onClose} />}
    </div>
  )
}