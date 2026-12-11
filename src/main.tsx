import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import { Toaster } from './ui/index.ts'
import { QueryClient } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { ApiProvider } from './lib/api/context.tsx'
import { supabaseAdapter } from './lib/api/supabaseAdapter.ts'
import { registerShopMutations } from './lib/shopMutations.ts'
import { shouldPersistQuery } from './lib/api/keys.ts'
import { registerPersistedCopyRemover } from './lib/localData.ts'
import { readRaw, removeKey, writeRaw } from './lib/storage.ts'
import { startNavigation } from './lib/navigation.ts'
const maxAge = 1000 * 60 * 60 * 24 * 7
const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: maxAge } } })
registerShopMutations(queryClient, supabaseAdapter)
const storage = { getItem: readRaw, setItem: writeRaw, removeItem: removeKey }
const persister = createSyncStoragePersister({ storage })
registerPersistedCopyRemover(() => { void persister.removeClient() })
function Root() {
  return (
    <>
      <Toaster position="top-center" duration={8000} />
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          maxAge,
          dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && shouldPersistQuery(q) },
        }}
        onSuccess={() => { void queryClient.resumePausedMutations() }}
      >
        <ApiProvider api={supabaseAdapter}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </ApiProvider>
      </PersistQueryClientProvider>
    </>
  )
}
startNavigation()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <Root />
    </ErrorBoundary>
  </StrictMode>,
)