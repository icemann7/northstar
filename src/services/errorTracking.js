/**
 * Error Tracking Service (Sentry)
 *
 * Provides error tracking, performance monitoring, and session replay.
 * Initialize early in app startup (main.jsx).
 *
 * NOTE: Sentry is loaded dynamically to prevent React module conflicts.
 */

/**
 * Sentry DSN from environment
 */
const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN

/**
 * Sentry instance (loaded dynamically)
 */
let Sentry = null

/**
 * Initialize Sentry error tracking
 *
 * Call this once at app startup in main.jsx
 */
export async function initErrorTracking() {
  if (!SENTRY_DSN) {
    console.warn('Sentry DSN not configured. Error tracking disabled.')
    return
  }

  try {
    // Dynamic import to prevent React module conflicts
    // Use variable to prevent Rollup from statically resolving the import
    const moduleId = '@sentry/react'
    Sentry = await import(/* @vite-ignore */ moduleId)

    Sentry.init({
      dsn: SENTRY_DSN,
      environment: import.meta.env.MODE,
      release: `northstar@${import.meta.env.VITE_APP_VERSION || '0.1.0'}`,

      // Performance monitoring
      integrations: [
        Sentry.browserTracingIntegration(),
        Sentry.replayIntegration({
          maskAllText: true,
          blockAllMedia: true,
        }),
      ],

      // Sample rates
      tracesSampleRate: import.meta.env.PROD ? 0.1 : 1.0,
      replaysSessionSampleRate: 0.1,
      replaysOnErrorSampleRate: 1.0,

      // Filter events
      beforeSend(event, hint) {
        // Don't send in development
        if (import.meta.env.DEV) {
          console.warn('Sentry event (dev):', event)
          return null
        }

        // Filter out known non-errors
        const message = event.message || hint?.originalException?.message || ''
        if (
          message.includes('ResizeObserver loop') ||
          message.includes('Network request failed') ||
          message.includes('Load failed')
        ) {
          return null
        }

        return event
      },

      // Ignore common errors
      ignoreErrors: [
        'ResizeObserver loop limit exceeded',
        'ResizeObserver loop completed with undelivered notifications',
        'Non-Error promise rejection captured',
        'Network request failed',
        'Failed to fetch',
        'Load failed',
        'ChunkLoadError',
      ],

      // Don't send from these URLs
      denyUrls: [/extensions\//i, /^chrome:\/\//i, /^moz-extension:\/\//i],
    })

    console.warn('Sentry initialized')
  } catch (error) {
    console.warn('Failed to initialize Sentry:', error)
  }
}

/**
 * Check if Sentry is configured
 */
export function isErrorTrackingConfigured() {
  return Boolean(SENTRY_DSN)
}

/**
 * Check if Sentry is initialized
 */
export function isErrorTrackingInitialized() {
  return Boolean(Sentry)
}

/**
 * Capture an exception
 */
export function captureException(error, context = {}) {
  if (!Sentry) return

  Sentry.captureException(error, {
    extra: context,
  })
}

/**
 * Capture a message
 */
export function captureMessage(message, level = 'info', context = {}) {
  if (!Sentry) return

  Sentry.captureMessage(message, {
    level,
    extra: context,
  })
}

/**
 * Set user context for error tracking
 */
export function setUser(user) {
  if (!Sentry) return

  if (user) {
    Sentry.setUser({
      id: user.id,
      email: user.email,
    })
  } else {
    Sentry.setUser(null)
  }
}

/**
 * Set custom context
 */
export function setContext(name, context) {
  if (!Sentry) return

  Sentry.setContext(name, context)
}

/**
 * Add breadcrumb
 */
export function addBreadcrumb(breadcrumb) {
  if (!Sentry) return

  Sentry.addBreadcrumb(breadcrumb)
}

/**
 * Start a performance transaction
 */
export function startTransaction(name, op) {
  if (!Sentry) return null

  return Sentry.startInactiveSpan({
    name,
    op,
  })
}

/**
 * Get Sentry ErrorBoundary component (must be called after init)
 */
export function getErrorBoundary() {
  return Sentry?.ErrorBoundary || null
}

/**
 * Wrap a component with Sentry error boundary
 * Note: Use this in a .jsx file, not here
 */
export function withErrorBoundary(Component, options = {}) {
  if (!Sentry) return Component

  return Sentry.withErrorBoundary(Component, {
    fallback: options.fallback || null,
    ...options,
  })
}
