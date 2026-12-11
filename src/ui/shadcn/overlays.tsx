import { useState, type ComponentPropsWithoutRef, type ElementType, type ReactNode } from 'react'
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
export type ModalProps = {
  opened: boolean
  onClose: () => void
  title?: ReactNode
  children?: ReactNode
  centered?: boolean
  size?: string
  fullScreen?: boolean
  withCloseButton?: boolean
  zIndex?: number
  closeOnClickOutside?: boolean
  closeOnEscape?: boolean
  className?: string
}
export function Modal({ opened, onClose, title, children, centered, size, fullScreen, withCloseButton, zIndex, closeOnClickOutside, closeOnEscape, className }: ModalProps) {
  return (
    <Dialog open={opened} onOpenChange={(next) => { if (!next) onClose() }}>
      <DialogContent
        className={cn(
          'sp-ui-modal',
          centered && 'sp-ui-modal-centered',
          fullScreen && 'sp-ui-modal-full',
          sizeClass(fullScreen ? 'full' : size),
          className,
        )}
        style={zIndex === undefined ? undefined : { zIndex }}
        showCloseButton={withCloseButton !== false}
        onInteractOutside={closeOnClickOutside === false ? (e) => e.preventDefault() : undefined}
        onEscapeKeyDown={closeOnEscape === false ? (e) => e.preventDefault() : undefined}
      >
        {title !== undefined && (
          <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription className="sr-only">{title}</DialogDescription></DialogHeader>
        )}
        {children}
      </DialogContent>
    </Dialog>
  )
}
function sizeClass(size?: string): string {
  return size === 'full' ? 'sp-ui-modal-full' : size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-md'
}
function MenuRoot({ children, opened, onChange }: {
  children: ReactNode
  opened?: boolean
  onChange?: (opened: boolean) => void
}) {
  const [internal, setInternal] = useState(false)
  const open = opened ?? internal
  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        if (opened === undefined) setInternal(next)
        onChange?.(next)
      }}
    >
      {children}
    </DropdownMenu>
  )
}
function MenuTarget({ children }: { children: ReactNode }) {
  return <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
}
function MenuDropdown({ children, className }: { children: ReactNode; className?: string }) {
  return <DropdownMenuContent align="end" className={cn('sp-ui-menu', className)}>{children}</DropdownMenuContent>
}
type MenuItemProps = ComponentPropsWithoutRef<typeof DropdownMenuItem> & {
  component?: ElementType
  to?: string
  leftSection?: ReactNode
  color?: string
}
function MenuItem({ component: Component, leftSection, color, className, children, ...props }: MenuItemProps) {
  const classes = cn(color === 'red' && 'sp-ui-menu-danger', className)
  if (Component) {
    return <DropdownMenuItem asChild className={classes}><Component {...props}>{leftSection}{children}</Component></DropdownMenuItem>
  }
  return <DropdownMenuItem className={classes} {...props}>{leftSection}{children}</DropdownMenuItem>
}
export const Menu = Object.assign(MenuRoot, {
  Target: MenuTarget,
  Dropdown: MenuDropdown,
  Item: MenuItem,
  Divider: DropdownMenuSeparator,
  Label: DropdownMenuLabel,
})