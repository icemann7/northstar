import { Component } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

/**
 * Tab-specific Error Boundary Component
 *
 * Catches JavaScript errors in individual tab components,
 * preventing one tab's error from crashing the entire results view.
 */
class TabErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error(`TabErrorBoundary [${this.props.tabName}]:`, error, errorInfo)
    // Could also report to error tracking service here
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="tab-error-fallback">
          <AlertTriangle size={32} />
          <h4>Unable to display {this.props.tabName || 'this tab'}</h4>
          <p className="error-message">
            {import.meta.env.DEV ? this.state.error?.message : 'An unexpected error occurred.'}
          </p>
          <button onClick={this.handleRetry} className="retry-button">
            <RotateCcw size={14} />
            Try Again
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export default TabErrorBoundary
