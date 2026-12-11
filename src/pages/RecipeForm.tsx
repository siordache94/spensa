import { Alert, Button, Center, CloseButton, Group, Input, Loader, SegmentedControl, Select, Stack, TagsInput, Text, Textarea, TextInput } from '../ui/index.ts'
import { useMediaQuery } from '../ui/hooks.ts'
import { GuardedModal } from '../components/GuardedModal.tsx'
import { Stepper } from '../components/Stepper.tsx'
import { amountStep } from '../lib/amountStep.ts'
import { type Ingredient } from '../lib/api/ingredients.ts'
import type { Recipe } from '../lib/api/recipes.ts'
import { useRecipeForm } from './useRecipeForm.ts'
type Unit = Ingredient['unit']
const SERVES = [1, 2, 3, 4, 6, 8]
const UNITS: { value: Unit; label: string }[] = [
  { value: 'g', label: 'g' },
  { value: 'ml', label: 'ml' },
  { value: 'count', label: 'count' },
  { value: 'to_taste', label: 'to taste' },
]
type Props = {
  recipe: Recipe | null
  onClose: () => void
}
export default function RecipeForm({ recipe, onClose }: Props) {
  const isMobile = useMediaQuery('(max-width: 48em)', true, { getInitialValueInEffect: false })
  const {
    editing, name, setName, tags, setTags, serves, setServes, instructions, setInstructions,
    lines, setLines, dirty, ingredientsQuery, ingredients, ingredientOf, unitOf, addIngredient, save,
    updateLine, removeLine, newLine, canSave, servesValid, ingredientError, submit,
  } = useRecipeForm(recipe, onClose)
  const failure = save.error?.message ?? addIngredient.error?.message ?? ingredientsQuery.error?.message
  return (
    <GuardedModal dirty={dirty} onClose={onClose} title={recipe ? 'Edit recipe' : 'Add recipe'} fullScreen={isMobile}>
      <form onSubmit={submit}>
        <Stack gap="md">
          {failure && <Alert color="red">{failure}</Alert>}
          <TextInput
            label="Name"
            required
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            error={name.trim() === '' ? 'Add a name.' : undefined}
          />
          <TagsInput label="Tags" placeholder="Type and press Enter" value={tags} onChange={setTags} clearable />
          {editing ? (
            <Text fw={500}>Amounts per serving</Text>
          ) : (
            <Input.Wrapper
              label="Serves"
              description={`Amounts below are for ${serves} servings.`}
              error={servesValid ? undefined : 'Choose servings.'}
            >
              <SegmentedControl
                fullWidth
                data={SERVES.map(String)}
                value={String(serves)}
                onChange={(value) => setServes(Number(value))}
              />
            </Input.Wrapper>
          )}
          <Text fw={500}>Ingredients</Text>
          {ingredientsQuery.isPending ? (
            <Center><Loader /></Center>
          ) : (
            <Stack gap="sm">
              {lines.map((line, index) => {
                const unit = unitOf(line.ingredientId)
                const ingredientName = ingredientOf(line.ingredientId)?.name
                const lineName = ingredientName ? `line ${index + 1}: ${ingredientName}` : `line ${index + 1}`
                const used = new Set(lines.map((l) => l.ingredientId))
                const options = ingredients
                  .filter((i) => !used.has(i.id) || i.id === line.ingredientId)
                  .map((i) => ({ value: i.id, label: i.name }))
                const q = line.query.trim()
                const matches = ingredients.some((i) => i.name.toLowerCase().includes(q.toLowerCase()))
                const offerCreate = line.ingredientId === null && q !== '' && !matches
                const amountError = unit && unit !== 'to_taste' && (line.amount === null || !(line.amount > 0))
                  ? 'Enter an amount above 0.'
                  : undefined
                return (
                  <Stack key={line.key} gap="xs">
                    <Group wrap="nowrap" gap="xs" align="flex-start">
                      <Select
                        aria-label={`Ingredient for ${lineName}`}
                        placeholder="Ingredient"
                        searchable
                        clearable
                        data={options}
                        value={line.ingredientId}
                        searchValue={line.query}
                        onSearchChange={(query) => updateLine(line.key, { query })}
                        onChange={(ingredientId) => updateLine(line.key, { ingredientId, query: '' })}
                        error={ingredientError(line.ingredientId)}
                        style={{ flex: 1, minWidth: 0 }}
                      />
                      <CloseButton aria-label={`Remove ${lineName}`} onClick={() => removeLine(line.key)} />
                    </Group>
                    {unit && unit !== 'to_taste' && (
                      <Stepper
                        aria-label={`Amount for ${lineName}`}
                        min={amountStep(unit, 0)}
                        step={amountStep(unit, line.amount)}
                        unit={unit}
                        value={line.amount}
                        onChange={(amount) => updateLine(line.key, { amount })}
                        error={amountError}
                      />
                    )}
                    {offerCreate && !line.creating && (
                      <Button
                        variant="light"
                        size="xs"
                        w="fit-content"
                        aria-label={`Create “${q}” for ${lineName}`}
                        onClick={() => updateLine(line.key, { creating: true, newUnit: 'g' })}
                      >
                        Create “{q}”
                      </Button>
                    )}
                    {line.creating && (
                      <Stack gap="xs">
                        <SegmentedControl
                          fullWidth
                          size="xs"
                          aria-label={`Unit for line ${index + 1}`}
                          data={UNITS}
                          value={line.newUnit}
                          onChange={(value) => updateLine(line.key, { newUnit: value as Unit })}
                        />
                        <Group gap="xs">
                          <Button
                            size="xs"
                            loading={addIngredient.isPending}
                            onClick={() =>
                              addIngredient.mutate({ name: q, unit: line.newUnit }, {
                                onSuccess: (ingredientId) => updateLine(line.key, {
                                  ingredientId,
                                  query: '',
                                  creating: false,
                                }),
                              })
                            }
                          >
                            Create
                          </Button>
                          <Button size="xs" variant="default" onClick={() => updateLine(line.key, { creating: false })}>
                            Cancel
                          </Button>
                        </Group>
                      </Stack>
                    )}
                  </Stack>
                )
              })}
              <Button variant="default" onClick={() => setLines((ls) => [...ls, newLine()])}>Add ingredient</Button>
            </Stack>
          )}
          <Textarea
            label="Instructions"
            placeholder="Markdown is fine"
            autosize
            minRows={6}
            value={instructions}
            onChange={(e) => setInstructions(e.currentTarget.value)}
          />
          <Button type="submit" disabled={!canSave} loading={save.isPending}>Save</Button>
        </Stack>
      </form>
    </GuardedModal>
  )
}