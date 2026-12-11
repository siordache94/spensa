import { useRef, useState } from 'react'
import { useCommand } from '../lib/api/command.ts'
import { addMeal, deleteMeal, moveMeal, restoreMeal, setMealCook } from '../lib/api/plan.ts'
import { notifyFailure } from './PlanEntryModals.tsx'
import type { UndoNotice } from './CheckinModals.tsx'
export function usePlanCommands() {
  const move = useCommand(moveMeal, { onError: notifyFailure })
  const copy = useCommand(addMeal, { onError: notifyFailure })
  const setCook = useCommand(setMealCook, { onError: notifyFailure })
  const remove = useCommand(deleteMeal, { onError: notifyFailure })
  const restore = useCommand(restoreMeal, { onError: notifyFailure })
  const [undo, setUndo] = useState<{ key: number; message: string; run: () => void } | null>(null)
  const undoKey = useRef(0)
  const showUndo: UndoNotice = (message, run) => setUndo({ key: ++undoKey.current, message, run })
  return { move, copy, setCook, remove, restore, undo, setUndo, undoKey, showUndo }
}