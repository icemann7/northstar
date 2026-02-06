/**
 * Stripe Pricing Configuration
 *
 * Defines subscription tiers, pricing, and feature limits for NORTHSTAR.
 * These IDs should match Stripe Dashboard products/prices.
 */

/**
 * Subscription tier identifiers
 */
export const PLANS = {
  FREE: 'free',
  PRO: 'pro',
  ENTERPRISE: 'enterprise',
}

/**
 * Feature keys for gating
 */
export const FEATURES = {
  WALK_FORWARD_VALIDATION: 'walkForwardValidation',
  MONTE_CARLO_SIMULATION: 'monteCarloSimulation',
  EXPORT_REPORTS: 'exportReports',
  API_ACCESS: 'apiAccess',
  PRIORITY_SUPPORT: 'prioritySupport',
  BENCHMARK_COMPARISON: 'benchmarkComparison',
  ADVANCED_INDICATORS: 'advancedIndicators',
  MULTI_ASSET_BACKTEST: 'multiAssetBacktest',
}

/**
 * Pricing tier definitions with Stripe price IDs and feature limits
 *
 * IMPORTANT: Update stripePriceId values with actual Stripe price IDs
 * after creating products in Stripe Dashboard.
 */
export const PRICING_TIERS = {
  [PLANS.FREE]: {
    name: 'Free',
    description: 'Get started with basic backtesting',
    priceMonthly: 0,
    priceYearly: 0,
    stripePriceIdMonthly: null,
    stripePriceIdYearly: null,
    popular: false,
    limits: {
      backtestsPerMonth: 10,
      customStrategies: 3,
      maxDateRangeYears: 1,
      maxAssetsPerBacktest: 1,
      [FEATURES.WALK_FORWARD_VALIDATION]: false,
      [FEATURES.MONTE_CARLO_SIMULATION]: false,
      [FEATURES.BENCHMARK_COMPARISON]: true,
      [FEATURES.EXPORT_REPORTS]: false,
      [FEATURES.API_ACCESS]: false,
      [FEATURES.PRIORITY_SUPPORT]: false,
      [FEATURES.ADVANCED_INDICATORS]: false,
      [FEATURES.MULTI_ASSET_BACKTEST]: false,
    },
    features: [
      '10 backtests per month',
      '3 custom strategies',
      '1 year historical data',
      'Basic technical indicators',
      'Benchmark comparison',
    ],
    cta: 'Get Started',
  },

  [PLANS.PRO]: {
    name: 'Pro',
    description: 'Advanced tools for serious traders',
    priceMonthly: 29,
    priceYearly: 290,
    // TODO: Replace with actual Stripe price IDs after creating products
    stripePriceIdMonthly: 'price_pro_monthly',
    stripePriceIdYearly: 'price_pro_yearly',
    popular: true,
    limits: {
      backtestsPerMonth: 100,
      customStrategies: 20,
      maxDateRangeYears: 5,
      maxAssetsPerBacktest: 5,
      [FEATURES.WALK_FORWARD_VALIDATION]: true,
      [FEATURES.MONTE_CARLO_SIMULATION]: true,
      [FEATURES.BENCHMARK_COMPARISON]: true,
      [FEATURES.EXPORT_REPORTS]: true,
      [FEATURES.API_ACCESS]: false,
      [FEATURES.PRIORITY_SUPPORT]: false,
      [FEATURES.ADVANCED_INDICATORS]: true,
      [FEATURES.MULTI_ASSET_BACKTEST]: true,
    },
    features: [
      '100 backtests per month',
      '20 custom strategies',
      '5 years historical data',
      'Walk-forward validation',
      'Monte Carlo simulation',
      'Export PDF reports',
      'Multi-asset portfolios',
      'Advanced indicators',
    ],
    cta: 'Start Pro Trial',
  },

  [PLANS.ENTERPRISE]: {
    name: 'Enterprise',
    description: 'Full power for professional traders',
    priceMonthly: 99,
    priceYearly: 990,
    // TODO: Replace with actual Stripe price IDs after creating products
    stripePriceIdMonthly: 'price_enterprise_monthly',
    stripePriceIdYearly: 'price_enterprise_yearly',
    popular: false,
    limits: {
      backtestsPerMonth: Infinity,
      customStrategies: Infinity,
      maxDateRangeYears: 10,
      maxAssetsPerBacktest: 20,
      [FEATURES.WALK_FORWARD_VALIDATION]: true,
      [FEATURES.MONTE_CARLO_SIMULATION]: true,
      [FEATURES.BENCHMARK_COMPARISON]: true,
      [FEATURES.EXPORT_REPORTS]: true,
      [FEATURES.API_ACCESS]: true,
      [FEATURES.PRIORITY_SUPPORT]: true,
      [FEATURES.ADVANCED_INDICATORS]: true,
      [FEATURES.MULTI_ASSET_BACKTEST]: true,
    },
    features: [
      'Unlimited backtests',
      'Unlimited strategies',
      '10 years historical data',
      'Everything in Pro',
      'API access',
      'Priority support',
      'Custom integrations',
    ],
    cta: 'Contact Sales',
  },
}

/**
 * Get pricing tier by plan ID
 * @param {string} plan - Plan identifier
 * @returns {object} Pricing tier configuration
 */
export function getPricingTier(plan) {
  return PRICING_TIERS[plan] || PRICING_TIERS[PLANS.FREE]
}

/**
 * Get feature limit for a plan
 * @param {string} plan - Plan identifier
 * @param {string} feature - Feature key
 * @returns {boolean|number} Feature limit value
 */
export function getFeatureLimit(plan, feature) {
  const tier = getPricingTier(plan)
  return tier.limits[feature]
}

/**
 * Check if a feature is available for a plan
 * @param {string} plan - Plan identifier
 * @param {string} feature - Feature key
 * @returns {boolean} Whether feature is available
 */
export function isFeatureAvailable(plan, feature) {
  const limit = getFeatureLimit(plan, feature)
  return limit === true || (typeof limit === 'number' && limit > 0)
}

/**
 * Get the minimum plan required for a feature
 * @param {string} feature - Feature key
 * @returns {string} Minimum plan ID
 */
export function getMinimumPlanForFeature(feature) {
  const planOrder = [PLANS.FREE, PLANS.PRO, PLANS.ENTERPRISE]

  for (const plan of planOrder) {
    if (isFeatureAvailable(plan, feature)) {
      return plan
    }
  }

  return PLANS.ENTERPRISE
}

/**
 * Calculate savings for annual billing
 * @param {string} plan - Plan identifier
 * @returns {object} Savings information
 */
export function getAnnualSavings(plan) {
  const tier = getPricingTier(plan)
  const monthlyTotal = tier.priceMonthly * 12
  const yearlySavings = monthlyTotal - tier.priceYearly
  const percentSavings = monthlyTotal > 0 ? Math.round((yearlySavings / monthlyTotal) * 100) : 0

  return {
    monthlyTotal,
    yearlyPrice: tier.priceYearly,
    savings: yearlySavings,
    percentSavings,
  }
}

/**
 * Get Stripe price ID for a plan and billing interval
 * @param {string} plan - Plan identifier
 * @param {string} interval - 'monthly' or 'yearly'
 * @returns {string|null} Stripe price ID
 */
export function getStripePriceId(plan, interval = 'monthly') {
  const tier = getPricingTier(plan)
  return interval === 'yearly' ? tier.stripePriceIdYearly : tier.stripePriceIdMonthly
}

/**
 * Compare two plans
 * @param {string} currentPlan - Current plan ID
 * @param {string} targetPlan - Target plan ID
 * @returns {string} 'upgrade', 'downgrade', or 'same'
 */
export function comparePlans(currentPlan, targetPlan) {
  const planOrder = { [PLANS.FREE]: 0, [PLANS.PRO]: 1, [PLANS.ENTERPRISE]: 2 }
  const currentLevel = planOrder[currentPlan] || 0
  const targetLevel = planOrder[targetPlan] || 0

  if (targetLevel > currentLevel) return 'upgrade'
  if (targetLevel < currentLevel) return 'downgrade'
  return 'same'
}
