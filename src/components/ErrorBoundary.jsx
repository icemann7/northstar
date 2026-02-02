import { Component } from 'react'

/**
 * Error Boundary Component
 *
 * Catches JavaScript errors anywhere in the child component tree,
 * logs errors, and displays a fallback UI instead of crashing the whole app.
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null, errorInfo: null }
  }

  static getDerivedStateFromError(error) {
    // Update state so the next render shows the fallback UI
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    // Log error to console for debugging
    console.error('ErrorBoundary caught an error:', error, errorInfo)
    this.setState({ errorInfo })

    // Could also log to an error reporting service here
    // e.g., Sentry, LogRocket, etc.
  }

  handleReload = () => {
    window.location.reload()
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null })
  }

  render() {
    if (this.state.hasError) {
      // Fallback UI
      return (
        <div style={styles.container}>
          <div style={styles.content}>
            <div style={styles.icon}>⚠️</div>
            <h1 style={styles.title}>Something went wrong</h1>
            <p style={styles.message}>
              The application encountered an unexpected error.
              This has been logged for investigation.
            </p>

            {import.meta.env.DEV && this.state.error && (
              <details style={styles.details}>
                <summary style={styles.summary}>Error Details (Dev Only)</summary>
                <pre style={styles.errorText}>
                  {this.state.error.toString()}
                  {this.state.errorInfo?.componentStack}
                </pre>
              </details>
            )}

            <div style={styles.buttons}>
              <button
                onClick={this.handleReset}
                style={styles.buttonSecondary}
              >
                Try Again
              </button>
              <button
                onClick={this.handleReload}
                style={styles.buttonPrimary}
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

// Inline styles to ensure they work even if CSS fails to load
const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0d1117',
    padding: '24px',
  },
  content: {
    maxWidth: '500px',
    textAlign: 'center',
    color: '#e6edf3',
  },
  icon: {
    fontSize: '64px',
    marginBottom: '24px',
  },
  title: {
    fontSize: '24px',
    fontWeight: '600',
    margin: '0 0 16px 0',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  message: {
    fontSize: '16px',
    color: '#8b949e',
    margin: '0 0 24px 0',
    lineHeight: '1.5',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  details: {
    textAlign: 'left',
    backgroundColor: '#161b22',
    borderRadius: '8px',
    padding: '16px',
    marginBottom: '24px',
  },
  summary: {
    cursor: 'pointer',
    color: '#58a6ff',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontSize: '14px',
    marginBottom: '12px',
  },
  errorText: {
    fontSize: '12px',
    color: '#f85149',
    overflow: 'auto',
    maxHeight: '200px',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    fontFamily: 'monospace',
    margin: 0,
  },
  buttons: {
    display: 'flex',
    gap: '12px',
    justifyContent: 'center',
  },
  buttonPrimary: {
    padding: '12px 24px',
    fontSize: '14px',
    fontWeight: '500',
    backgroundColor: '#58a6ff',
    color: '#0d1117',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  buttonSecondary: {
    padding: '12px 24px',
    fontSize: '14px',
    fontWeight: '500',
    backgroundColor: 'transparent',
    color: '#e6edf3',
    border: '1px solid #30363d',
    borderRadius: '6px',
    cursor: 'pointer',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
}

export default ErrorBoundary
