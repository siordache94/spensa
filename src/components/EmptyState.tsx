import { Button, Stack, Text } from '../ui/index.ts'
import { Link } from 'react-router'
type EmptyStateAction = {
  label: string
  onClick?: () => void
  to?: string
}
type EmptyStateProps = {
  title: string
  reason?: string
  action?: EmptyStateAction
}
export function EmptyState({ title, reason, action }: EmptyStateProps) {
  return (
    <Stack align="flex-start" gap="sm" py="md">
      <Text fw={600}>{title}</Text>
      {reason && <Text size="sm" c="var(--sp-text2)">{reason}</Text>}
      {action && (action.to
        ? <Button component={Link} to={action.to} onClick={action.onClick}>{action.label}</Button>
        : <Button onClick={action.onClick}>{action.label}</Button>
      )}
    </Stack>
  )
}