export type AuthScreen = 'signIn' | 'signUp' | 'checkEmail' | 'resetRequest' | 'resetSent' | 'setPassword' | 'signedIn'
type SignUpOutcome = 'signedIn' | 'checkEmail' | 'refused'
type AuthEvent =
  | { type: 'signedUp'; outcome: SignUpOutcome }
  | { type: 'recovery' }
  | { type: 'resetRequested' }
  | { type: 'back' }
export function initialScreen(inviteCode: string): AuthScreen {
  return inviteCode ? 'signUp' : 'signIn'
}
export function signUpOutcome(input: {
  user: { id: string } | null
  session: unknown | null
  error: { message: string } | null
}): SignUpOutcome {
  if (input.error) return 'refused'
  if (input.session) return 'signedIn'
  return input.user ? 'checkEmail' : 'refused'
}
export function reduceAuth(screen: AuthScreen, event: AuthEvent): AuthScreen {
  switch (event.type) {
    case 'signedUp':
      return event.outcome === 'refused' ? screen : event.outcome
    case 'recovery':
      return 'setPassword'
    case 'resetRequested':
      return 'resetSent'
    case 'back':
      return 'signIn'
  }
}