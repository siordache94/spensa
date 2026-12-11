import { createElement, type ReactNode } from 'react'
import { toast as sonner } from 'sonner'
type ShowInput = {
  message: ReactNode
  title?: string
  id?: string
  autoClose?: number
}
function body(message: ReactNode, title?: string): ReactNode {
  return title === undefined
    ? message
    : createElement('div', null, createElement('strong', null, title), createElement('div', null, message))
}
export const toast = {
  show: ({ message, title, id, autoClose }: ShowInput): string =>
    String(sonner(body(message, title), { id, duration: autoClose })),
  error: (e: Error | string, title?: string): string => {
    const detail = e instanceof Error ? e.message : e
    return String(sonner.error(title ?? detail, { description: title === undefined ? undefined : detail, duration: 8000 }))
  },
  hide: (id: string): string => { sonner.dismiss(id); return id },
}