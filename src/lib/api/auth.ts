import { useQuery } from '@tanstack/react-query'
import { defineCommand } from './command.ts'
import { useApi } from './context.tsx'
import { keys } from './keys.ts'
import { ApiError } from './port.ts'
import { readTrust } from '../deviceTrust.ts'
export const INVITE_ONLY_MESSAGE = 'Spensa is invite-only. Ask a household member for an invite link.'
const AUTH_ERROR_KEYS = ['error', 'error_code', 'error_description'] as const
export function readAuthRedirectError(search: string, hash: string): string | null {
  for (const source of [search, hash]) {
    const params = new URLSearchParams(source.replace(/^[?#]/, ''))
    const description = params.get('error_description') ?? ''
    const error = params.get('error') ?? ''
    if (!description && !error) continue
    const text = description || error
    return /invite-only/i.test(text) ? INVITE_ONLY_MESSAGE : text
  }
  return null
}
export function stripAuthRedirectError(search: string, hash: string): { search: string; hash: string } {
  if (readAuthRedirectError(search, hash) === null) return { search, hash }
  const strip = (source: string) => {
    const params = new URLSearchParams(source.replace(/^[?#]/, ''))
    if (!AUTH_ERROR_KEYS.some((key) => params.has(key))) return source
    for (const key of AUTH_ERROR_KEYS) params.delete(key)
    const text = params.toString()
    return text ? `${source[0] === '#' ? '#' : '?'}${text}` : ''
  }
  return { search: strip(search), hash: strip(hash) }
}
export function useMyId(): string | null | undefined {
  const api = useApi()
  return useQuery({
    queryKey: keys.auth.uid(),
    staleTime: Infinity,
    queryFn: async () => (await api.auth.currentUserId()) ?? readTrust()?.userId ?? null,
  }).data
}
export function useAuthSession() {
  const api = useApi()
  return useQuery({ queryKey: keys.auth.session(), queryFn: () => api.auth.session() })
}
export const signIn = defineCommand<{ email: string; password: string }>({
  name: 'auth.signIn',
  run: (api, { email, password }) => api.auth.signIn(email.trim(), password),
  invalidates: () => [],
})
export const signUp = defineCommand<{ email: string; password: string; inviteCode: string }, { needsConfirmation: boolean }>({
  name: 'auth.signUp',
  run: async (api, { email, password, inviteCode }) => {
    try {
      return await api.auth.signUp(email.trim(), password, inviteCode.trim() || undefined)
    } catch (e) {
      if (e instanceof ApiError && (e.status === 403 || e.message.includes('invite-only'))) throw new Error(INVITE_ONLY_MESSAGE)
      throw e
    }
  },
  invalidates: () => [],
})
export const resendConfirmation = defineCommand<{ email: string }>({
  name: 'auth.resendConfirmation',
  run: (api, { email }) => api.auth.resendConfirmation(email.trim()),
  invalidates: () => [],
})
export const requestPasswordReset = defineCommand<{ email: string }>({
  name: 'auth.requestPasswordReset',
  run: (api, { email }) => api.auth.requestPasswordReset(email.trim(), `${window.location.origin}${window.location.pathname}`),
  invalidates: () => [],
})
export const setNewPassword = defineCommand<{ password: string }>({
  name: 'auth.setNewPassword',
  run: async (api, { password }) => {
    await api.auth.updatePassword(password)
    await api.auth.signOut('local')
  },
  invalidates: () => [],
})
export const signInWithGoogle = defineCommand<void>({
  name: 'auth.signInWithGoogle',
  run: (api) => api.auth.signInWithGoogle(window.location.href),
  invalidates: () => [],
})
export const signOut = defineCommand<void>({
  name: 'auth.signOut',
  run: (api) => api.auth.signOut('global'),
  invalidates: () => [],
})