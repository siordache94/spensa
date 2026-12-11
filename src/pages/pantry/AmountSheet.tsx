import { useState } from 'react'
import { Button, Group, Modal, Stack, Text } from '../../ui/index.ts'
import { formatQuantity, visibleUnit } from '../../lib/format.ts'
import { useModalOverlay } from '../../lib/navigation.ts'
import { Stepper } from '../../components/Stepper.tsx'
import { amountStep } from '../../lib/amountStep.ts'
import type { Ingredient, Line } from './types.ts'
export function AmountSheet({ ingredient, line, action, onConfirm, onClose }: {
  ingredient: Ingredient
  line: Line
  action: 'used' | 'set'
  onConfirm: (amount: number) => void
  onClose: () => void
}) {
  const [value, setValue] = useState<number | null>(line.qty)
  const close = useModalOverlay(onClose)
  const unit = visibleUnit(ingredient.unit)
  const label = action === 'used' ? 'Amount used' : 'Remaining'
  const invalid = value === null || !Number.isFinite(value) || value < 0 || (action === 'used' && value <= 0)
  return (
    <Modal opened onClose={close} title={action === 'used' ? `Used: ${ingredient.name}` : `Set remaining: ${ingredient.name}`} centered size="sm">
      <Stack gap="md">
        <Text size="sm" c="dimmed">Now {formatQuantity(line.qty ?? 0, ingredient.unit)}</Text>
        <Stepper
          value={value}
          onChange={setValue}
          min={0}
          step={amountStep(ingredient.unit, value)}
          allowDecimal={ingredient.unit !== 'count'}
          unit={unit || undefined}
          label={label}
          aria-label={`${label} for ${ingredient.name}`}
          error={value === null || Number.isNaN(value) ? ' ' : undefined}
        />
        <Group grow>
          <Button variant="default" onClick={close}>Cancel</Button>
          <Button disabled={invalid} onClick={() => value !== null && onConfirm(value)}>Confirm</Button>
        </Group>
      </Stack>
    </Modal>
  )
}