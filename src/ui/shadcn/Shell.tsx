import { useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import { IconCalendarWeek, IconCarrot, IconChefHat, IconChevronDown, IconFridge, IconSettings, IconShoppingCart, type Icon } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { toast } from '../toast.ts'
import { useWaitingShopMutations } from '../../lib/offlineQueue.ts'
import { useCommand } from '../../lib/api/command.ts'
import { rotateInviteCode, type HouseholdRow } from '../../lib/api/household.ts'
import { signOut } from '../../lib/api/auth.ts'
import { clearLocalData } from '../../lib/localData.ts'
import { useModalOverlay, useNavigationGuard } from '../../lib/navigation.ts'
import { useOnline } from '../../lib/useOnline.ts'
import './shell.css'
const navItems: { to: string; label: string; short?: string; end: boolean; icon: Icon }[] = [
  { to: '/', label: 'Plan', end: true, icon: IconCalendarWeek },
  { to: '/recipes', label: 'Recipes', end: false, icon: IconChefHat },
  { to: '/pantry', label: 'Pantry', end: false, icon: IconFridge },
  { to: '/shop', label: 'Shop', end: false, icon: IconShoppingCart },
  { to: '/ingredients', label: 'Ingredients', short: 'Items', end: false, icon: IconCarrot },
]
function NavButton({ to, label, short, end, icon: NavIcon, side, badge = 0 }: (typeof navItems)[number] & { side?: boolean; badge?: number }) {
  const guard = useNavigationGuard()
  return (
    <NavLink
      to={to}
      end={end}
      className="sp-sh-tab"
      aria-label={badge > 0 ? `${label}, ${badge} ${badge === 1 ? 'meal' : 'meals'} to confirm` : label}
      onClick={(e) => { if (!guard.request(to)) e.preventDefault() }}
    >
      <NavIcon size={side ? 22 : 24} stroke={1.75} aria-hidden />
      <span className="sp-sh-tab-long">{label}</span>
      {short && <span className="sp-sh-tab-short" aria-hidden>{short}</span>}
      {badge > 0 && <span className="sp-sh-tab-badge" aria-hidden>{badge}</span>}
    </NavLink>
  )
}
function OfflineBadge() {
  const waiting = useWaitingShopMutations()
  const online = useOnline()
  if (waiting === 0) return null
  return <span className="sp-sh-offline" role="status">{online ? `Syncing ${waiting}` : `Offline — ${waiting} waiting`}</span>
}
function savedAt(ms: number): string {
  const d = new Date(ms)
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString()
    ? time
    : `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} ${time}`
}
function CopyButton({ value, children }: { value: string; children: (copied: boolean) => ReactNode }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      type="button"
      variant="outline"
      className="sp-sh-copy"
      onClick={() => { void navigator.clipboard.writeText(value).then(() => setCopied(true)).catch(() => toast.error('Could not copy', 'Copy failed')) }}
    >
      {children(copied)}
    </Button>
  )
}
function HouseholdMenu({ household }: { household: HouseholdRow }) {
  const queryClient = useQueryClient()
  const guard = useNavigationGuard()
  const inviteUrl = `${window.location.origin}/?invite=${household.invite_code}`
  const [confirmOpen, setConfirmOpen] = useState(false)
  const closeConfirm = useModalOverlay(() => setConfirmOpen(false), confirmOpen)
  const rotate = useCommand(rotateInviteCode, {
    onSuccess: () => setConfirmOpen(false),
    onError: (err) => toast.error(err, 'Could not change the invite code'),
  })
  const leave = useCommand(signOut, { onSuccess: () => clearLocalData(queryClient) })
  async function shareLink() {
    try {
      await navigator.share({ title: 'Join my Spensa household', url: inviteUrl })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      toast.error(String(err), 'Could not share')
    }
  }
  return (
    <>
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="p-6">
          <DialogHeader><DialogTitle>New invite code?</DialogTitle></DialogHeader>
          <p className="sp-sh-dim">The current code, link and QR stop working. People already in the household stay in.</p>
          <div className="sp-sh-dialog-actions">
            <Button variant="outline" onClick={closeConfirm}>Cancel</Button>
            <Button disabled={rotate.isPending} onClick={() => rotate.mutate()}>New invite code</Button>
          </div>
        </DialogContent>
      </Dialog>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="sp-sh-hh" aria-label={`Household menu: ${household.name}`}>
            <span className="sp-sh-hh-name">{household.name}</span>
            <IconChevronDown size={16} stroke={1.75} aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="sp-sh-menu">
          <div className="sp-sh-menu-block">
            <div className="sp-sh-invite-row">
              <span className="sp-sh-dim">Invite code: <span className="sp-sh-mono">{household.invite_code}</span></span>
              <CopyButton value={household.invite_code}>{(copied) => (copied ? 'Copied' : 'Copy')}</CopyButton>
            </div>
            <div className="sp-sh-qr"><QRCodeSVG value={inviteUrl} size={180} /></div>
            <p className="sp-sh-dim sp-sh-center">Scan to join</p>
            <p className="sp-sh-mono sp-sh-invite-url">{inviteUrl}</p>
            <div className="sp-sh-invite-actions">
              <CopyButton value={inviteUrl}>{(copied) => (copied ? 'Copied' : 'Copy link')}</CopyButton>
              {typeof navigator.share === 'function' && <Button variant="outline" onClick={() => { void shareLink() }}>Share</Button>}
            </div>
            <Button variant="ghost" onClick={() => setConfirmOpen(true)}>New invite code</Button>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link to="/settings" onClick={(e) => { if (!guard.request('/settings')) e.preventDefault() }}>
              <IconSettings size={18} stroke={1.75} aria-hidden /> Settings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => leave.mutate()}>Sign out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
function SettingsButton() {
  const guard = useNavigationGuard()
  return (
    <Button variant="ghost" size="icon" asChild aria-label="Settings">
      <Link to="/settings" onClick={(e) => { if (!guard.request('/settings')) e.preventDefault() }}>
        <IconSettings size={22} stroke={1.75} aria-hidden />
      </Link>
    </Button>
  )
}
type Props = {
  household: HouseholdRow
  verifiedAt: number | null
  online: boolean
  unreadMeals: number
  children: ReactNode
}
export function ShadcnShell({ household, verifiedAt, online, unreadMeals, children }: Props) {
  const badge = (to: string) => (to === '/' ? unreadMeals : 0)
  return (
    <div className="sp-sh">
      <header className="sp-sh-header">
        <div className="sp-sh-row">
          <div className="sp-sh-brand-group">
            <span className="sp-sh-brand">Spensa</span>
            <OfflineBadge />
          </div>
          <div className="sp-sh-actions">
            <SettingsButton />
            <HouseholdMenu household={household} />
          </div>
        </div>
        {!online && (
          <p className="sp-sh-offline-note" role="status">
            Offline — showing saved data{verifiedAt === null ? '' : ` from ${savedAt(verifiedAt)}`}
          </p>
        )}
      </header>
      <nav className="sp-sh-side" aria-label="Primary">
        {navItems.map((item) => <NavButton key={item.to} {...item} side badge={badge(item.to)} />)}
      </nav>
      <main className="sp-sh-main">
        <div className="sp-page-frame">{children}</div>
      </main>
      <nav className="sp-sh-tabs" aria-label="Primary">
        {navItems.map((item) => <NavButton key={item.to} {...item} badge={badge(item.to)} />)}
      </nav>
    </div>
  )
}