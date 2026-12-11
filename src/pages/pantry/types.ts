import type { EditLine } from '../../domain/pantryEdits.ts'
import type { Tables } from '../../lib/database.types.ts'
import type { PantryDraft } from '../../lib/pantryDraft.ts'
export type Ingredient = Tables<'ingredients'>
export type Line = EditLine
export type Base = { lines: Line[]; shown: string[] }
export type Draft = PantryDraft