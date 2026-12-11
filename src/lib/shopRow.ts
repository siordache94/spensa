export const ACK_DWELL_MS = 3000
export const ACK_COYOTE_MS = 3000
type RowKind = 'list' | 'cart'
type RowAction = 'buy' | 'acknowledge' | 'putBack'
export type TapTarget = 'row' | 'name' | 'pencil' | 'putBack'
type TapAction = 'tick' | 'edit' | 'acknowledge' | 'untick' | 'ignore'
type TapInput = {
  row: RowKind
  held?: boolean
  target?: TapTarget
  ackedAt?: number
  at: number
}
export function tapAction({ row, held = false, target = 'row', ackedAt, at }: TapInput): TapAction {
  if (target === 'pencil') return 'edit'
  if (row === 'list') return 'tick'
  if (target === 'putBack') return 'untick'
  if (held) return 'acknowledge'
  if (ackedAt !== undefined && at - ackedAt < ACK_COYOTE_MS) return 'ignore'
  return 'untick'
}
type RowFacts = {
  name: string
  figure?: string
  unit?: string
  free?: string
  pack?: string
  note?: string
}
const actionVerb: Record<RowAction, string> = { buy: 'Buy', acknowledge: 'Acknowledge', putBack: 'Put back' }
export function rowFactsLabel(row: RowFacts): string {
  const amount = row.free ?? [row.figure, row.unit].filter(Boolean).join(' ')
  return [row.name, amount, row.pack, row.note].filter((part): part is string => Boolean(part)).join(', ')
}
export function rowLabel(row: RowFacts, action: RowAction): string {
  return `${actionVerb[action]} ${rowFactsLabel(row)}`
}