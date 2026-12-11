import { Button, Group, Stack } from '../../ui/index.ts'
export function AlsoBought({ name, onKeep, onPutBack }: { name: string; onKeep: () => void; onPutBack: () => void }) {
  return (
    <Stack gap={8}>
      <span>Partner also bought {name}.</span>
      <Group gap="xs">
        <Button size="compact-sm" variant="default" onClick={onKeep}>Keep both</Button>
        <Button size="compact-sm" variant="default" onClick={onPutBack}>Put one back</Button>
      </Group>
    </Stack>
  )
}