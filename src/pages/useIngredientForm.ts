import { useState, type FormEvent } from 'react'
import { useDirty } from '../components/GuardedModal.tsx'
import { useCommand } from '../lib/api/command.ts'
import { deleteIngredient, saveIngredient, useIngredientUsage, type Ingredient } from '../lib/api/ingredients.ts'
type Unit = Ingredient['unit']
export function useIngredientForm(
  ingredient: Ingredient | null,
  onClose: () => void,
  onDeleted: (ingredient: Ingredient) => void,
) {
  const [name, setName] = useState(ingredient?.name ?? '')
  const [unit, setUnit] = useState<Unit>(ingredient?.unit ?? 'g')
  const [category, setCategory] = useState(ingredient?.category ?? '')
  const [pack, setPack] = useState<number | null>(ingredient?.pack_size ?? null)
  const [shelf, setShelf] = useState<number | null>(ingredient?.shelf_life_days ?? null)
  const [min, setMin] = useState<number | null>(ingredient?.min_stock ?? null)
  const [confirming, setConfirming] = useState(false)
  const dirty = useDirty({ name, unit, category, pack, shelf, min })
  const usage = useIngredientUsage(ingredient?.id)
  const usedIn = usage.data ?? []
  const inUse = usedIn.length > 0
  const toTaste = unit === 'to_taste'
  const packValue = pack === 0 ? null : pack
  const shelfValue = shelf === 0 ? null : shelf
  const minValue = min
  const packError = packValue !== null && !(packValue > 0) ? 'Must be more than 0' : undefined
  const shelfError = shelfValue !== null && !(Number.isInteger(shelfValue) && shelfValue > 0) ? 'Whole days, more than 0' : undefined
  const minError = minValue !== null && !(minValue >= 0) ? 'Must be 0 or more' : undefined
  const invalidNumbers = !toTaste && !!(packError || shelfError || minError)
  const canSave = name.trim() !== '' && !invalidNumbers
  const save = useCommand(saveIngredient, { onSuccess: onClose })
  const remove = useCommand(deleteIngredient, {
    onSuccess: () => { if (ingredient) onDeleted(ingredient); onClose() },
  })
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!canSave) return
    save.mutate({ id: ingredient?.id ?? null, row: {
      name: name.trim(),
      unit,
      category: category.trim() || null,
      pack_size: toTaste ? null : packValue,
      shelf_life_days: toTaste ? null : shelfValue,
      min_stock: toTaste ? null : minValue,
    } })
  }
  const suffix = toTaste ? undefined : unit
  const failure = save.error?.message ?? remove.error?.message ?? usage.error?.message
  return {
    name, setName, unit, setUnit, category, setCategory,
    pack, setPack, shelf, setShelf, min, setMin,
    confirming, setConfirming, dirty, usage, usedIn, inUse,
    toTaste, packError, shelfError, minError, canSave, save, remove,
    submit, suffix, failure,
  }
}