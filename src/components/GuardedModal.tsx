import { useEffect, useRef, useState } from 'react'
import { Button, Group, Modal, Text } from '../ui/index.ts'
import type { ModalProps } from '../ui/index.ts'
import { useModalOverlay, useOverlay } from '../lib/navigation.ts'
type Props = Omit<ModalProps, 'opened'> & { dirty: boolean }
export function GuardedModal({ dirty, onClose, children, ...rest }: Props) {
  const [asking, setAsking] = useState(false)
  const dirtyRef = useRef(dirty)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    dirtyRef.current = dirty
    onCloseRef.current = onClose
  })
  const overlay = useOverlay(() => {
    if (dirtyRef.current) {
      setAsking(true)
      return 'stayed'
    }
    onCloseRef.current()
    return 'closed'
  })
  const tryClose = () => {
    if (dirty) {
      setAsking(true)
      return
    }
    overlay.close()
    onClose()
  }
  return (
    <>
      <Modal opened onClose={tryClose} {...rest}>
        {children}
      </Modal>
      {asking && (
        <AskingModal
          onKeep={() => setAsking(false)}
          onDiscard={() => {
            setAsking(false)
            onClose()
          }}
        />
      )}
    </>
  )
}
function AskingModal({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  const close = useModalOverlay(onKeep)
  return (
    <Modal opened onClose={close} title="Discard changes?" centered size="sm" withCloseButton={false} zIndex={400}>
      <Text size="sm">Your edits will be lost.</Text>
      <Group grow>
        <Button variant="default" data-autofocus onClick={close}>Keep editing</Button>
        <Button color="red" onClick={onDiscard}>Discard</Button>
      </Group>
    </Modal>
  )
}
export function useDirty(state: unknown) {
  const [initial] = useState(() => JSON.stringify(state))
  return JSON.stringify(state) !== initial
}