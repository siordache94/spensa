import type { AuthSession } from './api/port.ts'
import { readJson, removeKey, writeJson } from './storage.ts'
export const OFFLINE_GRACE_MS = 24 * 60 * 60 * 1000
export type DeviceTrust = { userId: string; metadata: Record<string, unknown>; verifiedAt: number }
type SessionSource = 'live' | 'trust' | 'none'
export type SessionResolution = {
  session: AuthSession | null
  source: SessionSource
  verifiedAt: number | null
  invalid: boolean
}
type TrustAuth = {
  session(): Promise<AuthSession | null>
  verifyUser(): Promise<'ok' | 'invalid' | 'unreachable'>
  recoveryPending?(): Promise<boolean>
}
const KEY = 'spensa.device.trust'
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
export function readTrust(): DeviceTrust | null {
  const raw = readJson<Record<string, unknown>>(KEY, isRecord, {})
  const { userId, metadata, verifiedAt } = raw
  if (typeof userId !== 'string' || typeof verifiedAt !== 'number' || !Number.isFinite(verifiedAt)) return null
  return { userId, metadata: isRecord(metadata) ? metadata : {}, verifiedAt }
}
export function recordTrust(session: AuthSession, now = Date.now()): void {
  writeJson(KEY, { userId: session.userId, metadata: session.metadata, verifiedAt: now })
}
export function clearTrust(): void {
  removeKey(KEY)
}
export function trustIsFresh(trust: DeviceTrust | null, now: number): boolean {
  if (!trust) return false
  const age = now - trust.verifiedAt
  return Number.isFinite(age) && age >= 0 && age <= OFFLINE_GRACE_MS
}
export function decideSession(input: {
  session: AuthSession | null
  online: boolean
  trust: DeviceTrust | null
  now: number
}): SessionResolution {
  const { session, online, trust, now } = input
  if (session) return { session, source: 'live', verifiedAt: online ? now : trust?.verifiedAt ?? null, invalid: false }
  if (online) return { session: null, source: 'none', verifiedAt: null, invalid: false }
  if (trust && trustIsFresh(trust, now)) {
    return {
      session: { userId: trust.userId, metadata: trust.metadata },
      source: 'trust',
      verifiedAt: trust.verifiedAt,
      invalid: false,
    }
  }
  return { session: null, source: 'none', verifiedAt: trust?.verifiedAt ?? null, invalid: false }
}
const trustedSession = (trust: DeviceTrust): AuthSession => ({ userId: trust.userId, metadata: trust.metadata })
export async function resolveSession(auth: TrustAuth, options: { online?: boolean; now?: number } = {}): Promise<SessionResolution> {
  const online = options.online ?? navigator.onLine !== false
  const now = options.now ?? Date.now()
  if (await auth.recoveryPending?.()) {
    clearTrust()
    return { session: null, source: 'none', verifiedAt: null, invalid: false }
  }
  const session = await auth.session().catch(() => null)
  const trust = readTrust()
  if (session) {
    if (online) recordTrust(session, now)
    return decideSession({ session, online, trust, now })
  }
  if (online && trust) {
    const verdict = await auth.verifyUser()
    if (verdict === 'invalid') {
      clearTrust()
      return { session: null, source: 'none', verifiedAt: null, invalid: true }
    }
    if (verdict === 'ok') recordTrust(trustedSession(trust), now)
    if (verdict === 'ok' || trustIsFresh(trust, now)) {
      return { session: trustedSession(trust), source: 'trust', verifiedAt: now, invalid: false }
    }
  }
  return decideSession({ session: null, online, trust, now })
}