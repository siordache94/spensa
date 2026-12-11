import { describe, expect, it } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary.tsx'
describe('ErrorBoundary', () => {
  it('renders its children when nothing threw', () => {
    const boundary = new ErrorBoundary({ children: 'the app' })
    expect(boundary.render()).toBe('the app')
  })
  it('turns a render throw into the fallback state instead of unmounting the root', () => {
    const error = new Error('boom')
    expect(ErrorBoundary.getDerivedStateFromError(error)).toEqual({ error })
  })
})