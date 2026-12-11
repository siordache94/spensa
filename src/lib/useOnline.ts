import { useSyncExternalStore } from 'react'
export function isOnline(nav?: { onLine?: boolean }): boolean {
  const source = nav ?? (typeof navigator === 'undefined' ? undefined : navigator)
  return source?.onLine !== false
}
function subscribe(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}
const getSnapshot = () => isOnline()
const getServerSnapshot = () => true
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
export type FinishBlock = 'offline' | 'waiting' | null
export function finishBlock({ online, waiting }: { online: boolean; waiting: number }): FinishBlock {
  if (!online) return 'offline'
  if (waiting > 0) return 'waiting'
  return null
}