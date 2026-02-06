/**
 * Feature Gate Hook
 *
 * Provides feature gating logic for checking subscription-based access.
 * Use this hook to conditionally enable/disable features based on plan.
 */

import { useCallback, useMemo } from 'react'
import { useSubscription, PLANS, FEATURES } from '../contexts/SubscriptionContext'
import {
  getFeatureLimit as _getFeatureLimit,
  getMinimumPlanForFeature as _getMinimumPlanForFeature,
} from '../services/stripe/pricing'

/**
 * Hook for checking feature access and managing usage limits
 *
 * @param {string} feature - Feature key to check
 * @returns {object} Feature gate state and helpers
 */
export function useFeatureGate(feature) {
  const {
    plan,
    canUseFeature,
    getLimit,
    getRequiredPlan,
    usage,
    incrementUsage,
    isWithinLimit,
    subscribe,
  } = useSubscription()

  // Check if feature is available
  const allowed = useMemo(() => {
    return canUseFeature(feature)
  }, [canUseFeature, feature])

  // Get the minimum plan required for this feature
  const requiredPlan = useMemo(() => {
    return getRequiredPlan(feature)
  }, [getRequiredPlan, feature])

  // Get the limit for this feature (if numeric)
  const limit = useMemo(() => {
    return getLimit(feature)
  }, [getLimit, feature])

  // Current usage for this feature
  const currentUsage = useMemo(() => {
    return usage[feature] || 0
  }, [usage, feature])

  // Check if within usage limit
  const withinLimit = useMemo(() => {
    if (typeof limit !== 'number') return allowed
    return isWithinLimit(feature, limit)
  }, [allowed, limit, isWithinLimit, feature])

  // Track usage
  const trackUsage = useCallback(
    (amount = 1) => {
      incrementUsage(feature, amount)
    },
    [incrementUsage, feature]
  )

  // Upgrade to required plan
  const upgrade = useCallback(
    async (interval = 'monthly') => {
      return subscribe(requiredPlan, interval)
    },
    [subscribe, requiredPlan]
  )

  return {
    // Access state
    allowed,
    withinLimit,
    currentPlan: plan,
    requiredPlan,

    // Limits
    limit,
    currentUsage,
    remaining: typeof limit === 'number' ? Math.max(0, limit - currentUsage) : Infinity,

    // Actions
    trackUsage,
    upgrade,
  }
}

/**
 * Hook for checking multiple features at once
 *
 * @param {string[]} features - Array of feature keys
 * @returns {object} Map of feature keys to access state
 */
export function useFeatureGates(features) {
  const { canUseFeature, getRequiredPlan, plan } = useSubscription()

  return useMemo(() => {
    const gates = {}
    for (const feature of features) {
      gates[feature] = {
        allowed: canUseFeature(feature),
        requiredPlan: getRequiredPlan(feature),
      }
    }
    return {
      ...gates,
      currentPlan: plan,
      anyAllowed: features.some(f => gates[f].allowed),
      allAllowed: features.every(f => gates[f].allowed),
    }
  }, [features, canUseFeature, getRequiredPlan, plan])
}

/**
 * Hook for checking plan-based access (not feature-based)
 *
 * @param {string} requiredPlan - Minimum required plan
 * @returns {object} Plan gate state
 */
export function usePlanGate(requiredPlan) {
  const { plan, subscribe } = useSubscription()

  const planOrder = [PLANS.FREE, PLANS.PRO, PLANS.ENTERPRISE]
  const currentIndex = planOrder.indexOf(plan)
  const requiredIndex = planOrder.indexOf(requiredPlan)

  const allowed = currentIndex >= requiredIndex

  const upgrade = useCallback(
    async (interval = 'monthly') => {
      return subscribe(requiredPlan, interval)
    },
    [subscribe, requiredPlan]
  )

  return {
    allowed,
    currentPlan: plan,
    requiredPlan,
    upgrade,
  }
}

/**
 * Helper to check if backtest can be run
 * Checks both feature access and usage limits
 */
export function useBacktestGate() {
  const { plan, usage, incrementUsage, isWithinLimit, getLimit, canUseFeature, subscribe } =
    useSubscription()

  const backtestLimit = getLimit('backtestsPerMonth')
  const currentCount = usage.backtestsThisMonth || 0
  const canRunBacktest = isWithinLimit('backtestsThisMonth', backtestLimit)

  // Check advanced features
  const canUseWalkForward = canUseFeature(FEATURES.WALK_FORWARD_VALIDATION)
  const canUseMonteCarlo = canUseFeature(FEATURES.MONTE_CARLO_SIMULATION)
  const maxDateRangeYears = getLimit('maxDateRangeYears')

  const trackBacktest = useCallback(() => {
    incrementUsage('backtestsThisMonth', 1)
  }, [incrementUsage])

  const upgrade = useCallback(
    async (interval = 'monthly') => {
      const targetPlan = plan === PLANS.FREE ? PLANS.PRO : PLANS.ENTERPRISE
      return subscribe(targetPlan, interval)
    },
    [subscribe, plan]
  )

  return {
    canRunBacktest,
    currentCount,
    limit: backtestLimit,
    remaining: Math.max(0, backtestLimit - currentCount),

    // Advanced features
    canUseWalkForward,
    canUseMonteCarlo,
    maxDateRangeYears,

    // Actions
    trackBacktest,
    upgrade,

    // Current plan
    plan,
  }
}

/**
 * Helper to check custom strategy limits
 */
export function useStrategyGate() {
  const { plan, getLimit, canUseFeature } = useSubscription()

  const strategyLimit = getLimit('customStrategies')
  const canExport = canUseFeature(FEATURES.EXPORT_REPORTS)

  // Get current strategy count from localStorage
  const getStrategyCount = useCallback(() => {
    try {
      const visual = JSON.parse(localStorage.getItem('northstar_custom_strategies') || '[]')
      const code = JSON.parse(localStorage.getItem('northstar_code_strategies') || '[]')
      return visual.length + code.length
    } catch {
      return 0
    }
  }, [])

  const currentCount = getStrategyCount()
  const canCreateStrategy = strategyLimit === Infinity || currentCount < strategyLimit

  return {
    canCreateStrategy,
    currentCount,
    limit: strategyLimit,
    remaining: strategyLimit === Infinity ? Infinity : Math.max(0, strategyLimit - currentCount),
    canExport,
    plan,
  }
}

// Re-export constants
export { PLANS, FEATURES }
