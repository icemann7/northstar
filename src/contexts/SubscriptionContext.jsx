/**
 * Subscription Context
 *
 * Provides subscription state and feature gating throughout the app.
 * Integrates with Stripe for payment processing and Supabase for persistence.
 */

import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useAuth } from './AuthContext'
import {
  PLANS,
  FEATURES,
  getPricingTier,
  getFeatureLimit,
  isFeatureAvailable,
  getMinimumPlanForFeature,
} from '../services/stripe/pricing'
import {
  getSubscriptionStatus,
  createCheckoutSession,
  openBillingPortal,
  isSubscriptionActive,
} from '../services/stripe/checkout'
import { isStripeConfigured } from '../services/stripe/client'

/**
 * Subscription context value shape
 */
const SubscriptionContext = createContext({
  // Subscription state
  plan: PLANS.FREE,
  status: 'inactive',
  periodEnd: null,
  loading: true,
  error: null,

  // Computed
  isActive: false,
  isPro: false,
  isEnterprise: false,
  tier: null,

  // Feature checking
  canUseFeature: () => false,
  getLimit: () => 0,
  getRequiredPlan: () => PLANS.FREE,

  // Actions
  subscribe: async () => {},
  manageBilling: async () => {},
  refresh: async () => {},

  // Usage tracking
  usage: {},
  incrementUsage: () => {},
  isWithinLimit: () => true,

  // Config
  isConfigured: false,
})

/**
 * Usage tracking keys
 */
const USAGE_KEYS = {
  BACKTESTS: 'backtestsThisMonth',
  CUSTOM_STRATEGIES: 'customStrategies',
}

/**
 * Get usage from localStorage
 */
function getStoredUsage(userId) {
  if (!userId) return {}
  const key = `northstar_usage_${userId}`
  const stored = localStorage.getItem(key)
  if (!stored) return {}

  try {
    const data = JSON.parse(stored)
    // Reset monthly counters if month changed
    const currentMonth = new Date().toISOString().slice(0, 7)
    if (data.month !== currentMonth) {
      return { month: currentMonth, [USAGE_KEYS.BACKTESTS]: 0 }
    }
    return data
  } catch {
    return {}
  }
}

/**
 * Save usage to localStorage
 */
function saveUsage(userId, usage) {
  if (!userId) return
  const key = `northstar_usage_${userId}`
  const currentMonth = new Date().toISOString().slice(0, 7)
  localStorage.setItem(key, JSON.stringify({ ...usage, month: currentMonth }))
}

/**
 * Subscription Provider Component
 */
export function SubscriptionProvider({ children }) {
  const { user, isAuthenticated } = useAuth()

  // Subscription state
  const [plan, setPlan] = useState(PLANS.FREE)
  const [status, setStatus] = useState('inactive')
  const [periodEnd, setPeriodEnd] = useState(null)
  const [stripeCustomerId, setStripeCustomerId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Usage tracking
  const [usage, setUsage] = useState({})

  /**
   * Load subscription status from database
   */
  const loadSubscription = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const subscription = await getSubscriptionStatus()
      setPlan(subscription.plan)
      setStatus(subscription.status)
      setPeriodEnd(subscription.periodEnd)
      setStripeCustomerId(subscription.stripeCustomerId)
    } catch (err) {
      console.error('Failed to load subscription:', err)
      setError(err.message)
      // Default to free on error
      setPlan(PLANS.FREE)
      setStatus('inactive')
    } finally {
      setLoading(false)
    }
  }, [])

  // Load subscription status on mount and auth change
  useEffect(() => {
    if (!isAuthenticated) {
      setPlan(PLANS.FREE)
      setStatus('inactive')
      setPeriodEnd(null)
      setStripeCustomerId(null)
      setLoading(false)
      setUsage({})
      return
    }

    loadSubscription()
    // Load usage from localStorage
    setUsage(getStoredUsage(user?.id))
  }, [isAuthenticated, user?.id, loadSubscription])

  /**
   * Subscribe to a plan
   */
  const subscribe = useCallback(
    async (targetPlan, interval = 'monthly') => {
      if (!isStripeConfigured()) {
        throw new Error('Payment system not configured')
      }

      if (!isAuthenticated) {
        throw new Error('Must be logged in to subscribe')
      }

      return createCheckoutSession({
        plan: targetPlan,
        interval,
      })
    },
    [isAuthenticated]
  )

  /**
   * Open billing portal
   */
  const manageBilling = useCallback(async () => {
    if (!isStripeConfigured()) {
      throw new Error('Payment system not configured')
    }

    if (!stripeCustomerId) {
      throw new Error('No active subscription to manage')
    }

    return openBillingPortal()
  }, [stripeCustomerId])

  /**
   * Check if a feature is available
   */
  const canUseFeature = useCallback(
    feature => {
      return isFeatureAvailable(plan, feature)
    },
    [plan]
  )

  /**
   * Get limit for a feature
   */
  const getLimit = useCallback(
    feature => {
      return getFeatureLimit(plan, feature)
    },
    [plan]
  )

  /**
   * Get minimum plan required for a feature
   */
  const getRequiredPlan = useCallback(feature => {
    return getMinimumPlanForFeature(feature)
  }, [])

  /**
   * Increment usage counter
   */
  const incrementUsage = useCallback(
    (key, amount = 1) => {
      if (!user?.id) return

      setUsage(prev => {
        const newUsage = {
          ...prev,
          [key]: (prev[key] || 0) + amount,
        }
        saveUsage(user.id, newUsage)
        return newUsage
      })
    },
    [user?.id]
  )

  /**
   * Check if usage is within limit
   */
  const isWithinLimit = useCallback(
    (key, limit) => {
      const currentUsage = usage[key] || 0
      if (limit === Infinity) return true
      return currentUsage < limit
    },
    [usage]
  )

  // Computed values
  const isActive = isSubscriptionActive(status)
  const isPro = plan === PLANS.PRO && isActive
  const isEnterprise = plan === PLANS.ENTERPRISE && isActive
  const tier = getPricingTier(plan)
  const isConfigured = isStripeConfigured()

  const value = {
    // Subscription state
    plan,
    status,
    periodEnd,
    loading,
    error,

    // Computed
    isActive,
    isPro,
    isEnterprise,
    tier,

    // Feature checking
    canUseFeature,
    getLimit,
    getRequiredPlan,

    // Actions
    subscribe,
    manageBilling,
    refresh: loadSubscription,

    // Usage tracking
    usage,
    incrementUsage,
    isWithinLimit,

    // Config
    isConfigured,
  }

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>
}

/**
 * Hook to access subscription context
 * @returns {object} Subscription context value
 */
export function useSubscription() {
  const context = useContext(SubscriptionContext)
  if (!context) {
    throw new Error('useSubscription must be used within a SubscriptionProvider')
  }
  return context
}

// Re-export constants for convenience
export { PLANS, FEATURES }
