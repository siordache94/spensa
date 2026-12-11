import type { EditLine } from '../domain/pantryEdits.ts'
import { formatQuantity, round3 } from './format.ts'
export type QuickAction = 'used' | 'set' | 'finished' | 'waste'
type QuickPatch = { qty: number; removed?: 'finished' | 'discard' }
export function applyQuickAction(line: Pick<EditLine, 'qty'>, action: QuickAction, amount = 0): QuickPatch {
  const current = line.qty ?? 0
  if (action === 'finished') return { qty: current, removed: 'finished' }
  if (action === 'waste') return { qty: current, removed: 'discard' }
  const value = Number.isFinite(amount) ? Math.max(0, amount) : 0
  const qty = action === 'set' ? value : Math.max(0, current - value)
  return { qty: round3(qty), removed: undefined }
}
export function changeSummary(
  line: Pick<EditLine, 'batchId' | 'qty' | 'removed'>,
  origin: Pick<EditLine, 'qty'> | undefined,
  unit: string | null | undefined,
): string | null {
  if (line.batchId === null || !origin) return null
  const before = formatQuantity(origin.qty ?? 0, unit)
  if (line.removed === 'finished') return `${before} → finished`
  if (line.removed === 'discard') return `${before} → threw away`
  const after = round3(line.qty ?? 0)
  if (after === round3(origin.qty ?? 0)) return null
  return `${before} → ${formatQuantity(after, unit)}`
}