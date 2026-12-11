import { useEffect, useState, type FormEvent } from 'react'
import { useCommand } from '../lib/api/command.ts'
import { useApi } from '../lib/api/context.tsx'
import {
  readAuthRedirectError, requestPasswordReset, resendConfirmation, setNewPassword, signIn, signInWithGoogle, signUp, stripAuthRedirectError,
} from '../lib/api/auth.ts'
import { initialScreen, reduceAuth, type AuthScreen } from '../lib/authFlow.ts'
const RESEND_COOLDOWN_S = 60
export function useAuthPage() {
  const api = useApi()
  const inviteFromLink = new URLSearchParams(window.location.search).get('invite') ?? ''
  const [screen, setScreen] = useState<AuthScreen>(() => initialScreen(inviteFromLink))
  const [inviteCode, setInviteCode] = useState(inviteFromLink)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [resendWait, setResendWait] = useState(0)
  const [redirectError] = useState(() => readAuthRedirectError(window.location.search, window.location.hash))
  const [error, setError] = useState<string | null>(redirectError)
  const fromGoogleRedirect = redirectError !== null && error === redirectError
  useEffect(() => {
    const { search, hash } = window.location
    const next = stripAuthRedirectError(search, hash)
    if (next.search !== search || next.hash !== hash) {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${next.search}${next.hash}`)
    }
  }, [])
  useEffect(() => api.live.onPasswordRecovery(() => {
    setScreen('setPassword')
    setError(null)
    setNotice(null)
  }), [api])
  useEffect(() => {
    if (resendWait <= 0) return
    const id = setTimeout(() => setResendWait((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [resendWait])
  const onFailure = (e: Error) => setError(e.message)
  const go = (next: AuthScreen) => { setScreen(next); setError(null); setNotice(null) }
  const back = () => {
    if (screen === 'setPassword') void api.auth.signOut('local').catch(() => {  })
    setPassword('')
    setConfirmPassword('')
    go('signIn')
  }
  const google = useCommand(signInWithGoogle, { onError: onFailure })
  const signingInCmd = useCommand(signIn, { onError: onFailure })
  const signingUpCmd = useCommand(signUp, {
    onError: onFailure,
    onSuccess: (out) => setScreen((current) => reduceAuth(current, { type: 'signedUp', outcome: out.needsConfirmation ? 'checkEmail' : 'signedIn' })),
  })
  const resend = useCommand(resendConfirmation, { onError: onFailure, onSuccess: () => setResendWait(RESEND_COOLDOWN_S) })
  const reset = useCommand(requestPasswordReset, {
    onError: onFailure,
    onSuccess: () => setScreen((current) => reduceAuth(current, { type: 'resetRequested' })),
  })
  const savePassword = useCommand(setNewPassword, {
    onError: onFailure,
    onSuccess: () => {
      setPassword('')
      setConfirmPassword('')
      go('signIn')
      setNotice('Password updated.')
    },
  })
  function submit(e: FormEvent) {
    e.preventDefault()
    if (screen === 'checkEmail' || screen === 'resetSent' || screen === 'signedIn') return
    if (screen !== 'setPassword' && !email.trim()) return setError('Enter your email.')
    if (screen === 'resetRequest') {
      setError(null)
      return reset.mutate({ email })
    }
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (screen === 'setPassword' && password !== confirmPassword) return setError("Passwords don't match.")
    setError(null)
    if (screen === 'signIn') signingInCmd.mutate({ email, password })
    else if (screen === 'signUp') signingUpCmd.mutate({ email, password, inviteCode })
    else savePassword.mutate({ password })
  }
  const withGoogle = screen === 'signIn' || screen === 'signUp'
  const title = screen === 'signIn' ? 'Sign in'
    : screen === 'signUp' ? 'Create account'
      : screen === 'resetRequest' ? 'Reset password'
        : screen === 'setPassword' ? 'Set a new password'
          : 'Check your email'
  return {
    screen, setScreen, inviteCode, setInviteCode, email, setEmail, password, setPassword,
    confirmPassword, setConfirmPassword, notice, setNotice, resendWait, setResendWait,
    redirectError, error, setError, fromGoogleRedirect, go, back,
    google, signingInCmd, signingUpCmd, resend, reset, savePassword, submit, withGoogle, title,
  }
}