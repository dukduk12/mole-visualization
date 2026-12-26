import { Component, type ErrorInfo, type ReactNode } from 'react'
import { StatusScreen } from './StatusScreen'

export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Mole Studio could not render this page.', error, info.componentStack)
  }

  render() {
    if (this.state.failed) return <StatusScreen kind="error" title="This page could not open" message="The workspace stopped while loading. Try reloading the page." onRetry={() => window.location.reload()} />
    return this.props.children
  }
}
