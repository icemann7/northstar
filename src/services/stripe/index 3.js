/**
 * Stripe Services Index
 *
 * Re-exports all Stripe-related services for convenient imports.
 */

// Client utilities
export { getStripe, isStripeConfigured, formatPrice, formatInterval } from './client'

// Pricing configuration
export {
  PLANS,
  FEATURES,
  PRICING_TIERS,
  getPricingTier,
  getFeatureLimit,
  isFeatureAvailable,
  getMinimumPlanForFeature,
  getAnnualSavings,
  getStripePriceId,
  comparePlans,
} from './pricing'

// Checkout and billing
export {
  createCheckoutSession,
  openBillingPortal,
  getSubscriptionStatus,
  isSubscriptionActive,
  isPaidSubscription,
  handleCheckoutSuccess,
  cancelSubscription,
} from './checkout'
