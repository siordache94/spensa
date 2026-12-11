import { Alert, Autocomplete, Button, Group, Input, SegmentedControl, Stack, Text, TextInput } from '../ui/index.ts'
import { useMediaQuery } from '../ui/hooks.ts'
import { IconLock } from '@tabler/icons-react'
import { GuardedModal } from '../components/GuardedModal.tsx'
import { Stepper } from '../components/Stepper.tsx'
import { amountStep } from '../lib/amountStep.ts'
import type { Ingredient } from '../lib/api/ingredients.ts'
import { useIngredientForm } from './useIngredientForm.ts'
type Unit = Ingredient['unit']
const UNITS: { value: Unit; label: string }[] = [
  { value: 'g', label: 'g' },
  { value: 'ml', label: 'ml' },
  { value: 'count', label: 'count' },
  { value: 'to_taste', label: 'to taste' },
]
const DEFAULT_CATEGORIES = ['produce', 'dairy', 'meat', 'fish', 'dry goods', 'frozen', 'other']
const BLANK_RULE = 'Optional · leave blank or 0 for none'
type Props = {
  ingredient: Ingredient | null
  categories: string[]
  onClose: () => void
  onDeleted: (ingredient: Ingredient) => void
}
export default function IngredientForm({ ingredient, categories, onClose, onDeleted }: Props) {
  const isMobile = useMediaQuery('(max-width: 48em)', true, { getInitialValueInEffect: false })
  const {
    name, setName, unit, setUnit, category, setCategory,
    pack, setPack, shelf, setShelf, min, setMin,
    confirming, setConfirming, dirty, usage, usedIn, inUse,
    toTaste, packError, shelfError, minError, canSave, save, remove,
    submit, suffix, failure,
  } = useIngredientForm(ingredient, onClose, onDeleted)
  return (
    <GuardedModal
      dirty={dirty}
      onClose={onClose}
      title={ingredient ? 'Edit ingredient' : 'Add ingredient'}
      fullScreen={isMobile}
    >
      <form onSubmit={submit}>
        <Stack gap="md">
          {failure && <Alert color="red">{failure}</Alert>}
          <TextInput label="Name" required value={name} onChange={(e) => setName(e.currentTarget.value)} />
          <Input.Wrapper
            label={(
              <Group component="span" gap={4} wrap="nowrap">
                <span>Unit</span>
                {inUse && <IconLock size={14} stroke={1.75} aria-hidden />}
              </Group>
            )}
            description={inUse
              ? `Locked: used in ${usedIn.length === 1 ? 'a recipe' : `${usedIn.length} recipes`}. Remove it from ${usedIn.length === 1 ? 'that recipe' : 'them'} to change the unit.`
              : undefined}
          >
            <SegmentedControl fullWidth data={UNITS} value={unit} onChange={(value) => setUnit(value as Unit)} disabled={inUse} />
          </Input.Wrapper>
          <Autocomplete
            label="Category"
            placeholder="None"
            data={[...DEFAULT_CATEGORIES, ...categories.filter((c) => !DEFAULT_CATEGORIES.includes(c))]}
            value={category}
            onChange={setCategory}
          />
          {!toTaste && (
            <>
              <Stepper label="Pack size" description={BLANK_RULE} min={0} step={amountStep(unit, pack)} unit={suffix} value={pack} onChange={setPack} error={packError} />
              <Stepper label="Shelf life" description={BLANK_RULE} min={0} step={1} unit="days" allowDecimal={false} value={shelf} onChange={setShelf} error={shelfError} />
              <Stepper label="Min stock" description={BLANK_RULE} min={0} step={amountStep(unit, min)} unit={suffix} value={min} onChange={setMin} error={minError} />
            </>
          )}
          {ingredient && (
            <Text size="sm">
              <Text component="span" fw={500}>Used in: </Text>
              {usage.isPending ? 'Loading…' : usedIn.length > 0 ? usedIn.join(', ') : 'No recipes yet.'}
            </Text>
          )}
          <Stack gap="xs">
            {ingredient && (confirming ? (
              <Button.Group>
                <Button color="red" fullWidth loading={remove.isPending} onClick={() => ingredient && remove.mutate({ id: ingredient.id })}>Delete</Button>
                <Button variant="default" fullWidth onClick={() => setConfirming(false)}>Keep</Button>
              </Button.Group>
            ) : (
              <Button color="red" variant="light" disabled={inUse || usage.isPending} onClick={() => setConfirming(true)}>
                Delete
              </Button>
            ))}
            {ingredient && inUse && <Text size="sm" c="dimmed">Remove it from these recipes to delete it.</Text>}
            <Button type="submit" disabled={!canSave} loading={save.isPending}>Save</Button>
          </Stack>
        </Stack>
      </form>
    </GuardedModal>
  )
}