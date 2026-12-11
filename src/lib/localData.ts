import type { QueryClient } from '@tanstack/react-query'
import { clearTrust } from './deviceTrust.ts'
import { clearPantryDrafts } from './pantryDraft.ts'
import { saveAcked } from './trip.ts'
let removePersistedCopy: () => void = () => {}
export function registerPersistedCopyRemover(remove: () => void): void {
  removePersistedCopy = remove
}
export function clearLocalData(queryClient: Pick<QueryClient, 'clear'>): void {
  clearTrust()
  clearPantryDrafts()
  removePersistedCopy()
  queryClient.clear()
  saveAcked([])
}