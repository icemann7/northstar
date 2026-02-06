/**
 * Analytics Service (PostHog)
 *
 * Provides event tracking, feature flags, and user identification.
 * Initialize early in app startup (main.jsx).
 */

/**
 * PostHog API key from environment
 */
const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY
const POSTHOG_HOST = import.meta.env.VITE_POSTHOG_HOST || 'https://app.posthog.com'

/**
 * Track if PostHog has been initialized
 */
let isInitialized = false

/**
 * PostHog instance (loaded dynamically to avoid hard dependency)
 */
let posthog = null

/**
 * Initialize PostHog analytics
 *
 * Call this once at app startup in main.jsx.
 * Dynamically imports posthog-js so the app works without it installed.
 */
export async function initAnalytics() {
  if (!POSTHOG_KEY) {
    console.warn('PostHog key not configured. Analytics disabled.')
    return
  }

  try {
    // Use variable to prevent Rollup from statically resolving the import
    const moduleId = 'posthog-js'
    const posthogModule = await import(/* @vite-ignore */ moduleId)
    posthog = posthogModule.default

    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: true,
      persistence: 'localStorage',
      loaded: () => {
        isInitialized = true
        console.warn('PostHog initialized')
      },
      // Respect Do Not Track
      respect_dnt: true,
      // Session recording (optional)
      enable_recording_console_log: false,
      // Privacy settings
      mask_all_text: true,
      mask_all_element_attributes: true,
    })
  } catch {
    console.warn('posthog-js not installed. Analytics disabled (no-op mode).')
  }
}

/**
 * Check if analytics is configured
 */
export function isAnalyticsConfigured() {
  return Boolean(POSTHOG_KEY)
}

/**
 * Identify a user
 */
export function identify(userId, properties = {}) {
  if (!isInitialized) return

  posthog.identify(userId, properties)
}

/**
 * Reset identity (on logout)
 */
export function reset() {
  if (!isInitialized) return

  posthog.reset()
}

/**
 * Track an event
 */
export function track(eventName, properties = {}) {
  if (!isInitialized) return

  posthog.capture(eventName, {
    ...properties,
    timestamp: new Date().toISOString(),
  })
}

/**
 * Set user properties
 */
export function setUserProperties(properties) {
  if (!isInitialized) return

  posthog.people.set(properties)
}

/**
 * Set user properties once (won't overwrite existing)
 */
export function setUserPropertiesOnce(properties) {
  if (!isInitialized) return

  posthog.people.set_once(properties)
}

/**
 * Increment a numeric property
 */
export function incrementProperty(property, amount = 1) {
  if (!isInitialized) return

  posthog.people.increment(property, amount)
}

/**
 * Check if a feature flag is enabled
 */
export function isFeatureEnabled(flagKey, defaultValue = false) {
  if (!isInitialized) return defaultValue

  return posthog.isFeatureEnabled(flagKey) ?? defaultValue
}

/**
 * Get feature flag value
 */
export function getFeatureFlag(flagKey, defaultValue = null) {
  if (!isInitialized) return defaultValue

  return posthog.getFeatureFlag(flagKey) ?? defaultValue
}

/**
 * Opt user out of tracking
 */
export function optOut() {
  if (!isInitialized) return

  posthog.opt_out_capturing()
}

/**
 * Opt user in to tracking
 */
export function optIn() {
  if (!isInitialized) return

  posthog.opt_in_capturing()
}

/**
 * Check if user has opted out
 */
export function hasOptedOut() {
  if (!isInitialized) return false

  return posthog.has_opted_out_capturing()
}

// ============================================================================
// Pre-defined Events
// ============================================================================

/**
 * Track page view
 */
export function trackPageView(pageName, properties = {}) {
  track('$pageview', {
    $current_url: window.location.href,
    page_name: pageName,
    ...properties,
  })
}

/**
 * Track backtest run
 */
export function trackBacktestRun(config) {
  track('backtest_run', {
    strategy: config.strategy,
    asset_count: config.assets?.length || 1,
    date_range_days: config.dateRangeDays,
    asset_class: config.assetClass,
  })
}

/**
 * Track backtest completion
 */
export function trackBacktestComplete(results) {
  track('backtest_complete', {
    total_return: results.totalReturn,
    sharpe_ratio: results.sharpeRatio,
    total_trades: results.totalTrades,
    duration_ms: results.durationMs,
  })
}

/**
 * Track strategy creation
 */
export function trackStrategyCreated(strategy) {
  track('strategy_created', {
    type: strategy.type, // 'visual' or 'code'
    name: strategy.name,
  })
}

/**
 * Track subscription started
 */
export function trackSubscriptionStarted(plan, interval) {
  track('subscription_started', {
    plan,
    interval,
  })
}

/**
 * Track subscription cancelled
 */
export function trackSubscriptionCancelled(plan) {
  track('subscription_cancelled', {
    plan,
  })
}

/**
 * Track feature gate hit
 */
export function trackFeatureGate(feature, requiredPlan) {
  track('feature_gate_hit', {
    feature,
    required_plan: requiredPlan,
  })
}

/**
 * Track onboarding events
 */
export function trackOnboarding(event, details = {}) {
  track(`onboarding_${event}`, details)
}

/**
 * Track error
 */
export function trackError(error, context = {}) {
  track('error', {
    message: error.message,
    stack: error.stack,
    ...context,
  })
}
