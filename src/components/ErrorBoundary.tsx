import { Component, type ErrorInfo, type ReactNode } from "react"
import { IconAlertTriangle } from "@tabler/icons-react"
import { Button } from "../ui/shadcn/primitives.tsx"
type Props = { children: ReactNode }
type State = { error: Error | null }
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }
  static getDerivedStateFromError(error: Error): State {
    return { error }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled render error", error, info.componentStack)
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background p-6 text-center text-foreground">
        <IconAlertTriangle className="size-8 text-destructive" aria-hidden="true" />
        <div className="flex flex-col gap-1">
          <h1 className="text-base font-medium">Something went wrong</h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            Your saved data is safe. Reload to continue.
          </p>
        </div>
        <Button onClick={() => window.location.reload()}>Reload</Button>
        {import.meta.env.DEV && (
          <pre className="max-w-full overflow-auto rounded-md bg-muted p-3 text-left text-xs text-muted-foreground">
            {this.state.error.message}
          </pre>
        )}
      </div>
    )
  }
}