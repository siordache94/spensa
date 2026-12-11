import { Button, Group, Modal, Text } from '../../ui/index.ts'
import { useModalOverlay } from '../../lib/navigation.ts'
export function DiscardConfirm({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  const close = useModalOverlay(onKeep)
  return (
    <Modal opened onClose={close} title="Discard changes?" centered size="sm" withCloseButton={false}>
      <Text size="sm">Your edits will be lost.</Text>
      <Group grow>
        <Button variant="default" data-autofocus onClick={close}>Keep editing</Button>
        <Button color="red" onClick={onDiscard}>Discard</Button>
      </Group>
    </Modal>
  )
}