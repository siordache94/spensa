import { useState } from 'react'
import { UndoToast } from '../components/UndoToast.tsx'
export function useDeletedUndo(restore: (id: string) => void) {
  const [undo, setUndo] = useState<{ id: string; name: string } | null>(null)
  const onDeleted = (item: { id: string; name: string }) => setUndo({ id: item.id, name: item.name })
  const toast = undo && (
    <UndoToast
      key={undo.id}
      message={`Deleted ${undo.name}`}
      onUndo={() => { restore(undo.id); setUndo(null) }}
      onExpire={() => setUndo(null)}
    />
  )
  return { onDeleted, toast }
}