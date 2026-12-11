import { useQuery } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { defineCommand, invalidateKeys } from './command.ts'
import { useApi } from './context.tsx'
import { keys } from './keys.ts'
import { ApiError, type Ingredient, type IngredientInput } from './port.ts'
export type {Ingredient }
export function useIngredients() {
  const api = useApi()
  return useQuery({ queryKey: keys.ingredients.all(), queryFn: () => api.ingredients.list() })
}
export const refreshIngredients = (qc: QueryClient) => invalidateKeys(qc, [keys.ingredients.all()])
export function useIngredientUsage(ingredientId: string | undefined) {
  const api = useApi()
  return useQuery({
    queryKey: keys.ingredients.usage(ingredientId),
    enabled: ingredientId !== undefined,
    queryFn: () => api.ingredients.usage(ingredientId!),
  })
}
export const saveIngredient = defineCommand<{ id: string | null; row: IngredientInput }>({
  name: 'ingredients.save',
  run: async (api, { id, row }) => {
    try {
      await api.ingredients.save(id, row)
    } catch (e) {
      if (e instanceof ApiError && e.code === '23505') throw new Error('An ingredient with this name already exists.')
      throw e
    }
  },
  invalidates: () => [keys.ingredients.all()],
})
export const createIngredient = defineCommand<{ name: string; unit: Ingredient['unit'] }, string>({
  name: 'ingredients.create',
  run: async (api, input) => {
    try {
      return await api.ingredients.create(input)
    } catch (e) {
      if (e instanceof ApiError && e.code === '23505') throw new Error('An ingredient with this name already exists.')
      throw e
    }
  },
  invalidates: () => [keys.ingredients.all()],
})
export const deleteIngredient = defineCommand<{ id: string }>({
  name: 'ingredients.delete',
  run: async (api, { id }) => {
    try {
      await api.trash.softDelete('ingredients', [id])
    } catch (e) {
      if (e instanceof ApiError && e.code === '23503') throw new Error('Remove it from these recipes to delete it.')
      throw e
    }
  },
  invalidates: () => [keys.ingredients.all()],
})
export const restoreIngredient = defineCommand<{ id: string }>({
  name: 'ingredients.restore',
  run: (api, { id }) => api.trash.restore('ingredients', [id]),
  invalidates: () => [keys.ingredients.all(), keys.pantry.all()],
})