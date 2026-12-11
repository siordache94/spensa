import { Switch } from '../../ui/index.ts'
import { toast } from '../../ui/toast.ts'
import { setPantryOnHand } from '../../lib/api/shop.ts'
import { useCommand } from '../../lib/api/command.ts'
import type { Ingredient } from './types.ts'
export function OnHandRow({ ingredient, editing, value, onChange }: {
  ingredient: Ingredient
  editing: boolean
  value: boolean
  onChange: (onHand: boolean) => void
}) {
  const toggle = useCommand(setPantryOnHand, { onError: (e) => toast.error(e) })
  const onHand = editing ? value : toggle.isPending ? !!toggle.variables?.onHand : ingredient.on_hand
  return (
    <div className="sp-lrow">
      <span className="sp-lrow-name">{ingredient.name}</span>
      <Switch
        radius={0}
        checked={onHand}
        label={onHand ? 'On hand' : 'Out'}
        onChange={(e) => (editing ? onChange(e.currentTarget.checked) : toggle.mutate({ id: ingredient.id, onHand: e.currentTarget.checked }))}
      />
    </div>
  )
}