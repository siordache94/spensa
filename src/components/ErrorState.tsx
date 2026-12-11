import { Button, Group, Stack, Text, Title } from '../ui/index.ts'
type ErrorStateProps = {
  variant?: 'full' | 'inline'
  title?: string
  message?: string
  onRetry: () => void
  retrying?: boolean
}
export function ErrorState({ variant = 'full', title = "Couldn't load", message = "Can't refresh. Showing saved data.", onRetry, retrying = false }: ErrorStateProps) {
  if (variant === 'inline') {
    return (
      <Group role="alert" wrap="nowrap" justify="space-between" gap="sm" px="md" py="xs">
        <Text size="sm" c="var(--sp-red)">{message}</Text>
        <Button variant="default" size="sm" loading={retrying} onClick={onRetry}>Retry</Button>
      </Group>
    )
  }
  return (
    <Stack role="alert" align="center" gap="md" py="xl" px="md" ta="center">
      <Title order={1} className="sp-heading" fz={20}>{title}</Title>
      <Button size="md" loading={retrying} onClick={onRetry}>Retry</Button>
    </Stack>
  )
}