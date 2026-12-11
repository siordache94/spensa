import { round3 } from './format.ts'
import type { EditLine } from '../domain/pantryEdits.ts'
export type PantryDraft = {
  lines: EditLine[]
  shown: string[]
  origin: EditLine[]
  version: string | undefined
  onHand: Record<string, boolean>
}
type StoredPantryDraft = PantryDraft & { savedAt: number }
type PantryDraftStorage = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
  readonly length?: number
  key?(index: number): string | null
}
export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000
const PREFIX = 'spensa.pantryDraft.'
export const pantryDraftKey = (householdId: string) => `${PREFIX}${householdId}`
function defaultStorage(): PantryDraftStorage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
function isLine(value: unknown): value is EditLine {
  if (!isRecord(value)) return false
  return (
    typeof value.key === 'string' &&
    (value.batchId === null || typeof value.batchId === 'string') &&
    typeof value.ingredientId === 'string' &&
    (value.qty === null || (typeof value.qty === 'number' && Number.isFinite(value.qty))) &&
    (value.expiry === null || typeof value.expiry === 'string') &&
    (value.removed === undefined || value.removed === 'finished' || value.removed === 'discard')
  )
}
function isLineArray(value: unknown): value is EditLine[] {
  return Array.isArray(value) && value.every(isLine)
}
function isStoredDraft(value: unknown): value is StoredPantryDraft {
  if (!isRecord(value)) return false
  return (
    isLineArray(value.lines) &&
    isLineArray(value.origin) &&
    Array.isArray(value.shown) &&
    value.shown.every((id) => typeof id === 'string') &&
    (value.version === undefined || typeof value.version === 'string') &&
    isRecord(value.onHand) &&
    Object.values(value.onHand).every((onHand) => typeof onHand === 'boolean') &&
    typeof value.savedAt === 'number' &&
    Number.isFinite(value.savedAt)
  )
}
export function loadPantryDraft(
  householdId: string,
  now: number = Date.now(),
  storage: PantryDraftStorage | null = defaultStorage(),
): PantryDraft | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(pantryDraftKey(householdId))
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isStoredDraft(parsed) || now - parsed.savedAt > DRAFT_TTL_MS) {
      storage.removeItem(pantryDraftKey(householdId))
      return null
    }
    return {
      lines: parsed.lines,
      shown: parsed.shown,
      origin: parsed.origin,
      version: parsed.version,
      onHand: parsed.onHand,
    }
  } catch {
    return null
  }
}
export function savePantryDraft(
  householdId: string,
  draft: PantryDraft,
  now: number = Date.now(),
  storage: PantryDraftStorage | null = defaultStorage(),
): void {
  if (!storage) return
  try {
    storage.setItem(pantryDraftKey(householdId), JSON.stringify({ ...draft, savedAt: now }))
  } catch {
  }
}
export function clearPantryDraft(
  householdId: string,
  storage: PantryDraftStorage | null = defaultStorage(),
): void {
  if (!storage) return
  try {
    storage.removeItem(pantryDraftKey(householdId))
  } catch {
  }
}
export function clearPantryDrafts(storage: PantryDraftStorage | null = defaultStorage()): void {
  if (!storage) return
  try {
    const keys: string[] = []
    for (let i = 0; i < (storage.length ?? 0); i++) {
      const key = storage.key?.(i)
      if (key?.startsWith(PREFIX)) keys.push(key)
    }
    keys.forEach((key) => storage.removeItem(key))
  } catch {
  }
}
export const draftNeedsRebase = (
  storedVersion: string | undefined,
  freshVersion: string | undefined,
): boolean => storedVersion !== undefined && freshVersion !== undefined && storedVersion !== freshVersion
export type DroppedChange = 'amount' | 'expiry' | 'removal'
export type DroppedEdit = {
  batchId: string
  ingredientId: string
  changes: DroppedChange[]
}
type RebaseResult = {
  lines: EditLine[]
  origin: EditLine[]
  shown: string[]
  dropped: DroppedEdit[]
}
const qtyOf = (line: EditLine) => (line.qty === null ? null : round3(line.qty))
function changedFields(old: EditLine, next: EditLine): DroppedChange[] {
  if (next.removed !== old.removed) return ['removal']
  const changes: DroppedChange[] = []
  if (qtyOf(next) !== qtyOf(old)) changes.push('amount')
  if (next.expiry !== old.expiry) changes.push('expiry')
  return changes
}
const byBatchId = (lines: EditLine[]) => {
  const map = new Map<string, EditLine>()
  for (const l of lines) if (l.batchId && !map.has(l.batchId)) map.set(l.batchId, l)
  return map
}
function droppedEdits(origin: EditLine[], draftByBatch: Map<string, EditLine>, freshIds: Set<string>): DroppedEdit[] {
  const dropped: DroppedEdit[] = []
  for (const old of origin) {
    if (!old.batchId || freshIds.has(old.batchId)) continue
    const next = draftByBatch.get(old.batchId)
    if (!next) continue
    const changes = changedFields(old, next)
    if (changes.length > 0) dropped.push({ batchId: old.batchId, ingredientId: old.ingredientId, changes })
  }
  return dropped
}
function rebaseLine(base: EditLine, originByBatch: Map<string, EditLine>, draftByBatch: Map<string, EditLine>): EditLine {
  const old = base.batchId ? originByBatch.get(base.batchId) : undefined
  const next = base.batchId ? draftByBatch.get(base.batchId) : undefined
  if (!old || !next) return base
  const changes = changedFields(old, next)
  if (changes.length === 0) return base
  return {
    ...base,
    qty: changes.includes('removal') ? base.qty : changes.includes('amount') ? next.qty : base.qty,
    expiry: changes.includes('removal') ? base.expiry : changes.includes('expiry') ? next.expiry : base.expiry,
    removed: next.removed,
  }
}
export function rebaseDraft(
  origin: EditLine[],
  draft: EditLine[],
  fresh: { lines: EditLine[]; shown: string[] },
): RebaseResult {
  const draftByBatch = byBatchId(draft)
  const originByBatch = byBatchId(origin)
  const freshIds = new Set(fresh.lines.flatMap((l) => (l.batchId ? [l.batchId] : [])))
  const rebased = fresh.lines.map((base) => rebaseLine(base, originByBatch, draftByBatch))
  const lines = [...rebased, ...draft.filter((l) => l.batchId === null && !l.removed)]
  const shown = [...fresh.shown]
  for (const line of lines) if (!shown.includes(line.ingredientId)) shown.push(line.ingredientId)
  return { lines, origin: fresh.lines, shown, dropped: droppedEdits(origin, draftByBatch, freshIds) }
}
export function onHandChanges(
  onHand: Record<string, boolean>,
  current: readonly { id: string; on_hand: boolean }[],
): { id: string; onHand: boolean }[] {
  const now = new Map(current.map((i) => [i.id, i.on_hand]))
  return Object.entries(onHand).flatMap(([id, value]) =>
    now.has(id) && now.get(id) !== value ? [{ id, onHand: value }] : [],
  )
}
export const droppedEditCount = (dropped: readonly DroppedEdit[]): number =>
  dropped.reduce((count, edit) => count + edit.changes.length, 0)