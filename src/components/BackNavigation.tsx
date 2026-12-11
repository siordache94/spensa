import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button, Group, Modal, Text } from '../ui/index.ts'
import {
  NavigationGuardContext,
  discardPending,
  getNavigationSnapshot,
  keepPrompt,
  requestNavigation,
  routeTitle,
  setNavigate,
  subscribeNavigation,
  syncLocation,
} from '../lib/navigation.ts'
const GUARD = { request: requestNavigation }
export function NavigationProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const snapshot = useSyncExternalStore(subscribeNavigation, getNavigationSnapshot, getNavigationSnapshot)
  useEffect(() => {
    setNavigate((to) => navigate(to))
    return () => setNavigate(null)
  }, [navigate])
  useEffect(() => {
    syncLocation(location.pathname, location.search, location.hash)
  }, [location.pathname, location.search, location.hash])
  useEffect(() => {
    document.title = routeTitle(location.pathname)
    window.scrollTo(0, 0)
  }, [location.pathname])
  return (
    <NavigationGuardContext.Provider value={GUARD}>
      {children}
      <Modal
        opened={snapshot.pending !== null}
        onClose={keepPrompt}
        title="Discard changes?"
        centered
        size="sm"
        withCloseButton={false}
      >
        <Text size="sm">Your edits will be lost.</Text>
        <Group grow>
          <Button variant="default" data-autofocus onClick={keepPrompt}>Keep editing</Button>
          <Button color="red" onClick={discardPending}>Discard</Button>
        </Group>
      </Modal>
    </NavigationGuardContext.Provider>
  )
}