export type PushEnv = {
  ios: boolean
  standalone: boolean
  supported: boolean
  permission: 'default' | 'granted' | 'denied'
}
export type PushStatus = 'install-ios' | 'unsupported' | 'blocked' | 'available'
export function pushStatus(env: PushEnv): PushStatus {
  if (env.ios && !env.standalone) return 'install-ios'
  if (!env.supported) return 'unsupported'
  if (env.permission === 'denied') return 'blocked'
  return 'available'
}
export const DISMISS_DAYS = 14
export function isDismissed(stamp: number | null, now: number): boolean {
  return stamp !== null && Number.isFinite(stamp) && now - stamp < DISMISS_DAYS * 86_400_000 && now >= stamp
}
export function keyToBytes(key: string): Uint8Array<ArrayBuffer> {
  const b64 = (key + '='.repeat((4 - (key.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(b64)
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}
export const toInputTime = (t: string): string => t.slice(0, 5)
export const isTime = (t: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)