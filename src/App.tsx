import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Center } from './ui/index.ts'
import { ShadcnShell } from './ui/shadcn/Shell.tsx'
import { Route, Routes } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useApi } from './lib/api/context.tsx'
import { refreshHousehold, useHouseholdRow, type HouseholdRow } from './lib/api/household.ts'
import { ErrorState } from './components/ErrorState.tsx'
import { Loading } from './components/Loading.tsx'
import { NavigationProvider } from './components/BackNavigation.tsx'
import { useOnline } from './lib/useOnline.ts'
import { useResyncSubscription } from './lib/api/push.ts'
import { clearLocalData } from './lib/localData.ts'
import { recordTrust, resolveSession, type SessionResolution } from './lib/deviceTrust.ts'
import { useCheckinsSync, useUnreadCheckins } from './lib/api/checkins.ts'
import AuthPage from './pages/AuthPage.tsx'
import HouseholdPage from './pages/HouseholdPage.tsx'
import NotFound from './pages/NotFound.tsx'
const PlanPage = lazy(() => import('./pages/PlanPage.tsx'))
const RecipesPage = lazy(() => import('./pages/RecipesPage.tsx'))
const PantryPage = lazy(() => import('./pages/PantryPage.tsx'))
const ShopPage = lazy(() => import('./pages/ShopPage.tsx'))
const IngredientsPage = lazy(() => import('./pages/IngredientsPage.tsx'))
const SettingsPage = lazy(() => import('./pages/SettingsPage.tsx'))
function Shell({ household, verifiedAt }: { household: HouseholdRow; verifiedAt: number | null }) {
  useResyncSubscription()
  useCheckinsSync()
  const online = useOnline()
  const unreadMeals = useUnreadCheckins().count
  return (
    <NavigationProvider>
      <ShadcnShell household={household} verifiedAt={verifiedAt} online={online} unreadMeals={unreadMeals}>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<PlanPage />} />
            <Route path="/recipes" element={<RecipesPage />} />
            <Route path="/pantry" element={<PantryPage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/ingredients" element={<IngredientsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ShadcnShell>
    </NavigationProvider>
  )
}
function SignedIn({ verifiedAt }: { verifiedAt: number | null }) {
  const queryClient = useQueryClient()
  const { data: household, isPending, error, isFetching } = useHouseholdRow()
  if (isPending) return <Center h="100vh"><Loading label="Loading household" /></Center>
  if (error && household === undefined) {
    return (
      <Center h="100vh">
        <ErrorState title="Couldn't load your household" onRetry={() => void refreshHousehold(queryClient)} retrying={isFetching} />
      </Center>
    )
  }
  if (!household) return <HouseholdPage />
  return <Shell household={household} verifiedAt={verifiedAt} />
}
function App() {
  const api = useApi()
  const queryClient = useQueryClient()
  const [resolution, setResolution] = useState<SessionResolution | undefined>(undefined)
  const userChecked = useRef(false)
  const signOutAndClear = useCallback(async () => {
    clearLocalData(queryClient)
    await api.auth.signOut('global').catch(() => {  })
    setResolution({ session: null, source: 'none', verifiedAt: null, invalid: true })
  }, [api, queryClient])
  const apply = useCallback((next: SessionResolution) => {
    if (next.invalid) clearLocalData(queryClient)
    setResolution(next)
  }, [queryClient])
  const resolve = useCallback(async () => apply(await resolveSession(api.auth)), [api, apply])
  useEffect(() => { void resolveSession(api.auth).then(apply) }, [api, apply])
  useEffect(() => api.live.onSessionChange(() => { void resolve() }), [api, resolve])
  useEffect(() => {
    const onOnline = () => { void resolve() }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [resolve])
  useEffect(() => {
    if (!resolution?.session || userChecked.current) return
    userChecked.current = true
    const current = resolution.session
    const check = (): Promise<void> => api.auth.verifyUser().then((result) => {
      if (result === 'invalid') return signOutAndClear()
      if (result === 'ok') return recordTrust(current)
      window.addEventListener('online', check, { once: true })
    })
    void check()
  }, [api, resolution, signOutAndClear])
  if (resolution === undefined) return <Center h="100vh"><Loading label="Loading" /></Center>
  if (!resolution.session) return <AuthPage />
  return <SignedIn verifiedAt={resolution.verifiedAt} />
}
export default App