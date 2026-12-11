import { createContext, useContext, type ReactNode } from 'react'
import type { DataPort } from './port.ts'
import { supabaseAdapter } from './supabaseAdapter.ts'
const ApiContext = createContext<DataPort>(supabaseAdapter)
export function ApiProvider({ api, children }: { api: DataPort; children: ReactNode }) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>
}
export const useApi = () => useContext(ApiContext)