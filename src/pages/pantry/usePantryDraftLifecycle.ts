import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { draftNeedsRebase, loadPantryDraft, savePantryDraft, rebaseDraft, type DroppedEdit } from '../../lib/pantryDraft.ts'
import { useDirtyGuard } from '../../lib/navigation.ts'
import { usePantryState } from '../../lib/api/pantry.ts'
import type { Base, Draft } from './types.ts'
export const pantryLineKey = { next: 0 }
export function usePantryDraftLifecycle({ household, base, version, draft, dirty, closeEditor, setDraft, setRebased, setEditing }: {
  household: ReturnType<typeof usePantryState>['household']
  base: Base | null
  version: ReturnType<typeof usePantryState>['version']
  draft: Draft | null
  dirty: boolean
  closeEditor: () => void
  setDraft: Dispatch<SetStateAction<Draft | null>>
  setRebased: Dispatch<SetStateAction<DroppedEdit[] | null>>
  setEditing: Dispatch<SetStateAction<boolean>>
}) {
  const [restoredFor, setRestoredFor] = useState<string | null>(null)
  useDirtyGuard(dirty, closeEditor)
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  useEffect(() => {
    if (!household || !base || restoredFor === household.id) return
    if (restoredFor !== null) {
      setDraft(null)
      setRebased(null)
      setEditing(false)
    }
    setRestoredFor(household.id)
    const stored = loadPantryDraft(household.id)
    if (!stored) return
    for (const line of stored.lines) {
      const match = /^new-(\d+)$/.exec(line.key)
      if (match) pantryLineKey.next = Math.max(pantryLineKey.next, Number(match[1]) + 1)
    }
    if (draftNeedsRebase(stored.version, version)) {
      const merged = rebaseDraft(stored.origin, stored.lines, base)
      setDraft({ lines: merged.lines, shown: merged.shown, origin: merged.origin, version, onHand: stored.onHand })
      setRebased(merged.dropped)
    } else {
      setDraft({ ...stored, version: version ?? stored.version })
    }
    setEditing(true)
  }, [household, base, version, restoredFor])
  useEffect(() => {
    if (!household || !draft || restoredFor !== household.id) return
    savePantryDraft(household.id, draft)
  }, [household, draft, restoredFor])
}