import { useMutationState } from '@tanstack/react-query'
import { SHOP_KEY } from './shopMutations.ts'
export function useWaitingShopMutations(): number {
  return useMutationState({ filters: { mutationKey: SHOP_KEY }, select: (m) => m.state.isPaused }).filter(Boolean).length
}