import { Alert, Anchor, Button, Center, Divider, PasswordInput, Stack, Text, TextInput } from '../ui/index.ts'
import { INVITE_ONLY_MESSAGE } from '../lib/api/auth.ts'
import { PRIVACY_URL } from './AccountData.tsx'
import { useAuthPage } from './useAuthPage.ts'
export default function AuthPage() {
  const {
    screen, inviteCode, setInviteCode, email, setEmail, password, setPassword,
    confirmPassword, setConfirmPassword, notice, resendWait, error, setError,
    fromGoogleRedirect, go, back, google, signingInCmd, signingUpCmd, resend, reset,
    savePassword, submit, withGoogle, title,
  } = useAuthPage()
  if (screen === 'signedIn') return null
  return (
    <Center mih="100vh">
      <div className="sp-panel sp-block sp-authcard">
        <form onSubmit={submit}>
          <Stack>
            <h1 className="sp-title">{title}</h1>
            {error && (
              <Alert color="red">
                {error}
                {fromGoogleRedirect && error === INVITE_ONLY_MESSAGE && (
                  <div>Google sign-in works only for emails a household member has added. Use the invite link to sign up with email instead.</div>
                )}
              </Alert>
            )}
            {notice && <Alert color="green">{notice}</Alert>}
            {withGoogle && (
              <>
                <Button type="button" variant="default" onClick={() => { setError(null); google.mutate() }}>
                  Continue with Google
                </Button>
                <Divider label="or" labelPosition="center" />
              </>
            )}
            {screen === 'checkEmail' && (
              <>
                <Text>Check your email to confirm, then sign in.</Text>
                <Text size="sm" className="sp-selectable">{email}</Text>
                <Button
                  type="button"
                  variant="default"
                  loading={resend.isPending}
                  disabled={resendWait > 0}
                  onClick={() => { setError(null); resend.mutate({ email }) }}
                >
                  {resendWait > 0 ? `Resend in ${resendWait}s` : 'Resend email'}
                </Button>
              </>
            )}
            {screen === 'resetSent' && (
              <>
                <Text>Check your email for the reset link.</Text>
                <Text size="sm" className="sp-selectable">{email}</Text>
              </>
            )}
            {(screen === 'signIn' || screen === 'signUp' || screen === 'resetRequest') && (
              <TextInput
                label="Email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.currentTarget.value)}
              />
            )}
            {(screen === 'signIn' || screen === 'signUp') && (
              <PasswordInput
                label="Password"
                autoComplete={screen === 'signIn' ? 'current-password' : 'new-password'}
                description={screen === 'signIn' ? undefined : 'At least 8 characters'}
                value={password}
                onChange={(e) => setPassword(e.currentTarget.value)}
              />
            )}
            {screen === 'signUp' && (
              <TextInput
                label="Invite code"
                description="From your invite link or a household member. Not needed if your email was approved."
                value={inviteCode}
                onChange={(e) => setInviteCode(e.currentTarget.value)}
              />
            )}
            {screen === 'setPassword' && (
              <>
                <PasswordInput
                  label="New password"
                  autoComplete="new-password"
                  description="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.currentTarget.value)}
                />
                <PasswordInput
                  label="Confirm password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.currentTarget.value)}
                />
              </>
            )}
            {screen === 'signIn' && <Button type="submit" loading={signingInCmd.isPending}>Sign in</Button>}
            {screen === 'signUp' && <Button type="submit" loading={signingUpCmd.isPending}>Create account</Button>}
            {screen === 'resetRequest' && <Button type="submit" loading={reset.isPending}>Send reset link</Button>}
            {screen === 'setPassword' && <Button type="submit" loading={savePassword.isPending}>Save password</Button>}
            {screen === 'signIn' && (
              <Button variant="subtle" type="button" onClick={() => go('resetRequest')}>Forgot password?</Button>
            )}
            {(screen === 'signIn' || screen === 'signUp') && (
              <Button variant="subtle" type="button" onClick={() => go(screen === 'signIn' ? 'signUp' : 'signIn')}>
                {screen === 'signIn' ? 'No account? Create one' : 'Have an account? Sign in'}
              </Button>
            )}
            {screen !== 'signIn' && screen !== 'signUp' && (
              <Button variant="subtle" type="button" onClick={back}>Back to sign in</Button>
            )}
            <Text size="sm" ta="center">
              <Anchor href={PRIVACY_URL} target="_blank" rel="noreferrer">Privacy notice</Anchor>
            </Text>
          </Stack>
        </form>
      </div>
    </Center>
  )
}