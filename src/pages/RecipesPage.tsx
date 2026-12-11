import { useState } from 'react'
import { Button, Group, Stack, TextInput } from '../ui/index.ts'
import { toast } from '../ui/toast.ts'
import { useQueryClient } from '@tanstack/react-query'
import { EmptyState } from '../components/EmptyState.tsx'
import { ErrorState } from '../components/ErrorState.tsx'
import { Loading } from '../components/Loading.tsx'
import { useCommand } from '../lib/api/command.ts'
import { refreshRecipes, restoreRecipe, useRecipes, type Recipe } from '../lib/api/recipes.ts'
import RecipeForm from './RecipeForm.tsx'
import RecipeView from './RecipeView.tsx'
import { useDeletedUndo } from './deletedUndo.tsx'
export default function RecipesPage() {
  const queryClient = useQueryClient()
  const { data, isPending, error, isFetching } = useRecipes()
  const [search, setSearch] = useState('')
  const [viewing, setViewing] = useState<Recipe | null>(null)
  const [editing, setEditing] = useState<Recipe | null | undefined>(undefined)
  const restore = useCommand(restoreRecipe, {
    onError: (e) => toast.error(e, 'Could not restore the recipe'),
  })
  const deleted = useDeletedUndo((id) => restore.mutate({ id }))
  const retry = () => { void refreshRecipes(queryClient) }
  if (error && !data) return <ErrorState title="Couldn't load recipes" onRetry={retry} retrying={isFetching} />
  if (isPending) return <Loading label="Loading recipes" />
  const recipes = data ?? []
  const term = search.trim()
  const needle = term.toLowerCase()
  const shown = recipes.filter(
    (r) => r.name.toLowerCase().includes(needle) || r.tags.some((t) => t.toLowerCase().includes(needle)),
  )
  return (
    <Stack className="sp-narrow">
      <Group justify="space-between" className="sp-page-heading">
        <h1 className="sp-title">Recipes</h1>
        {recipes.length > 0 && <Button onClick={() => setEditing(null)}>Add recipe</Button>}
      </Group>
      {error && <ErrorState variant="inline" message="Can't refresh. Showing saved recipes." onRetry={retry} retrying={isFetching} />}
      {recipes.length > 0 && <TextInput placeholder="Search" aria-label="Search recipes" value={search} onChange={(e) => setSearch(e.currentTarget.value)} />}
      {recipes.length === 0 && (
        <EmptyState
          title="No recipes yet"
          reason="Add your first one."
          action={{ label: 'Add recipe', onClick: () => setEditing(null) }}
        />
      )}
      {recipes.length > 0 && shown.length === 0 && (
        <EmptyState
          title="No matches"
          reason={`Nothing matches “${term}”.`}
          action={{ label: 'Clear search', onClick: () => setSearch('') }}
        />
      )}
      <Stack gap={0}>
        {shown.map((r) => (
          <button type="button" key={r.id} className="sp-lrow" onClick={() => setViewing(r)}>
            <span className="sp-lrow-main">
              <span className="sp-lrow-name">{r.name}</span>
            </span>
            {r.tags.length > 0 && (
              <span className="sp-lrow-meta">
                {r.tags.map((tag) => <span key={tag} className="sp-chip">{tag}</span>)}
              </span>
            )}
          </button>
        ))}
      </Stack>
      {viewing && (
        <RecipeView
          recipe={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setEditing(viewing)
            setViewing(null)
          }}
          onDeleted={deleted.onDeleted}
        />
      )}
      {deleted.toast}
      {editing !== undefined && (
        <RecipeForm recipe={editing} onClose={() => setEditing(undefined)} />
      )}
    </Stack>
  )
}