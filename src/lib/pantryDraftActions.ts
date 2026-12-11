import { useMutation, useQueryClient, type UseMutationOptions } from '@tanstack/react-query'
import type { PantryEdits } from '../domain/pantryEdits.ts'
import { defineCommand, runCommand } from './api/command.ts'
import { useApi } from './api/context.tsx'
import { keys } from './api/keys.ts'
type PantryDraftSave = {
  edits: PantryEdits
  onHand: { id: string; onHand: boolean }[]
}
const savePantryDraftCommand = defineCommand<PantryDraftSave>({
  name: 'pantry.saveDraft',
  run: async (api, { edits, onHand }) => {
    await Promise.all(onHand.map(({ id, onHand }) => api.ingredients.setOnHand(id, onHand)))
    if (edits.adjustments.length > 0 || edits.newBatches.length > 0 || edits.expiries.length > 0) {
      await api.pantry.saveEdits(edits)
    }
  },
  invalidates: () => [keys.pantry.all()],
  when: 'settled',
})
export function useSavePantryDraft(
  options: Omit<UseMutationOptions<void, Error, PantryDraftSave>, 'mutationFn'> = {},
) {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationFn: (input: PantryDraftSave) => runCommand(queryClient, api, savePantryDraftCommand, input),
  })
}