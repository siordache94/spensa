import { useQuery } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { defineCommand, invalidateKeys } from './command.ts'
import { useApi } from './context.tsx'
import { keys } from './keys.ts'
import { ApiError, type Recipe, type RecipeSave } from './port.ts'
export type { Recipe }
export const RECIPE_IN_USE_MESSAGE = 'Remove it from these planned meals to delete it.'
export function useRecipes() {
  const api = useApi()
  return useQuery({ queryKey: keys.recipes.all(), queryFn: () => api.recipes.list() })
}
export const refreshRecipes = (qc: QueryClient) => invalidateKeys(qc, [keys.recipes.all()])
export function useRecipeOptions(enabled = true) {
  const api = useApi()
  return useQuery({ queryKey: keys.recipes.options(), enabled, queryFn: () => api.recipes.options() })
}
export function usePlannedForRecipe(recipeId: string) {
  const api = useApi()
  return useQuery({ queryKey: keys.recipes.planned(recipeId), queryFn: () => api.recipes.planned(recipeId) })
}
export const saveRecipe = defineCommand<RecipeSave>({
  name: 'recipes.save',
  run: (api, input) => api.recipes.save(input),
  invalidates: () => [keys.recipes.all()],
})
export const deleteRecipe = defineCommand<{ id: string }>({
  name: 'recipes.delete',
  run: async (api, { id }) => {
    try {
      await api.trash.softDelete('recipes', [id])
    } catch (e) {
      if (e instanceof ApiError && e.code === '23503') throw new Error(RECIPE_IN_USE_MESSAGE)
      throw e
    }
  },
  invalidates: () => [keys.recipes.all()],
})
export const restoreRecipe = defineCommand<{ id: string }>({
  name: 'recipes.restore',
  run: (api, { id }) => api.trash.restore('recipes', [id]),
  invalidates: () => [keys.recipes.all()],
})
const refreshAfterMeals = (recipeId: string) => [keys.recipes.planned(recipeId), keys.plan.plannedMeals(), keys.pantry.all()]
export const unplanRecipeMeals = defineCommand<{ recipeId: string; ids: string[] }>({
  name: 'recipes.unplanMeals',
  run: (api, { ids }) => api.trash.softDelete('planned_meals', ids),
  when: 'settled',
  invalidates: ({ recipeId }) => refreshAfterMeals(recipeId),
})
export const restoreRecipeMeals = defineCommand<{ recipeId: string; ids: string[] }>({
  name: 'recipes.restoreMeals',
  run: (api, { ids }) => api.trash.restore('planned_meals', ids),
  when: 'settled',
  invalidates: ({ recipeId }) => refreshAfterMeals(recipeId),
})