import { useState, type FormEvent } from 'react'
import { recipeLinesPayload } from '../domain/mealLines.ts'
import { createIngredient, useIngredients, type Ingredient } from '../lib/api/ingredients.ts'
import { saveRecipe, type Recipe } from '../lib/api/recipes.ts'
import { useCommand } from '../lib/api/command.ts'
import { useDirty } from '../components/GuardedModal.tsx'
type Unit = Ingredient['unit']
type Line = {
  key: number
  ingredientId: string | null
  amount: number | null
  query: string
  creating: boolean
  newUnit: Unit
}
let lastKey = 0
function newLine(patch: Partial<Line> = {}): Line {
  return { key: ++lastKey, ingredientId: null, amount: null, query: '', creating: false, newUnit: 'g', ...patch }
}
export function useRecipeForm(recipe: Recipe | null, onClose: () => void) {
  const editing = recipe !== null
  const [name, setName] = useState(recipe?.name ?? '')
  const [tags, setTags] = useState<string[]>(recipe?.tags ?? [])
  const [serves, setServes] = useState(recipe?.serves ?? 2)
  const [instructions, setInstructions] = useState(recipe?.instructions ?? '')
  const [lines, setLines] = useState<Line[]>(() =>
    recipe
      ? recipe.recipe_ingredients.map((ri) => newLine({
          ingredientId: ri.ingredient_id,
          amount: ri.qty_per_portion,
        }))
      : [],
  )
  const dirty = useDirty({ name, tags, serves, instructions, lines: lines.map((l) => [l.ingredientId, l.amount]) })
  const ingredientsQuery = useIngredients()
  const ingredients = ingredientsQuery.data ?? []
  const ingredientOf = (id: string | null) => ingredients.find((i) => i.id === id)
  const unitOf = (id: string | null) => ingredientOf(id)?.unit
  const addIngredient = useCommand(createIngredient)
  const save = useCommand(saveRecipe, { onSuccess: onClose })
  function updateLine(key: number, patch: Partial<Line>) {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  }
  function removeLine(key: number) {
    setLines((ls) => ls.filter((l) => l.key !== key))
  }
  const ids = lines.map((l) => l.ingredientId)
  const noDuplicates = new Set(ids).size === ids.length
  const linesComplete = lines.every((l) =>
    l.ingredientId !== null &&
    (unitOf(l.ingredientId) === 'to_taste' || (typeof l.amount === 'number' && l.amount > 0)),
  )
  const servesValid = editing || serves > 0
  const canSave = name.trim() !== '' && servesValid && noDuplicates && linesComplete && !ingredientsQuery.isPending
  const duplicateIds = new Set(ids.filter((id): id is string => id !== null && ids.indexOf(id) !== ids.lastIndexOf(id)))
  function ingredientError(id: string | null) {
    if (id === null) return 'Choose an ingredient.'
    return duplicateIds.has(id) ? 'Already used on another line.' : undefined
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!canSave) return
    save.mutate({
      id: recipe?.id ?? null,
      name: name.trim(),
      instructions,
      tags,
      serves,
      lines: recipeLinesPayload(
        lines.map((line) => ({
          ingredientId: line.ingredientId,
          qty: line.amount,
          toTaste: unitOf(line.ingredientId) === 'to_taste',
        })),
        serves,
        editing ? 'edit' : 'create',
      ),
    })
  }
  return {
    editing, name, setName, tags, setTags, serves, setServes, instructions, setInstructions,
    lines, setLines, dirty, ingredientsQuery, ingredients, ingredientOf, unitOf, addIngredient, save,
    updateLine, removeLine, canSave, servesValid, ingredientError, submit, newLine,
  }
}