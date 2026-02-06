/**
 * Stripe Client Service
 *
 * Provides lazy-loaded Stripe.js instance for frontend integration.
 * Uses publishable key from environment variables.
 */

/**
 * Stripe publishable key from environment
 */
const STRIPE_PUBLISHABLE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY

/**
 * Cached Stripe promise - initialized lazily on first use
 */
let stripePromise = null

/**
 * Get Stripe.js instance
 *
 * Lazily loads Stripe.js on first call and caches the promise.
 * Returns null if publishable key is not configured or @stripe/stripe-js is not installed.
 *
 * @returns {Promise<Stripe|null>} Stripe instance or null
 */
export function getStripe() {
  if (!STRIPE_PUBLISHABLE_KEY) {
    console.warn('Stripe publishable key not configured. Set VITE_STRIPE_PUBLISHABLE_KEY in .env')
    return Promise.resolve(null)
  }

  if (!stripePromise) {
    // Use variable to prevent Rollup from statically resolving the import
    const moduleId = '@stripe/stripe-js'
    stripePromise = import(/* @vite-ignore */ moduleId)
      .then(({ loadStripe }) => loadStripe(STRIPE_PUBLISHABLE_KEY))
      .catch(() => {
        console.warn('@stripe/stripe-js not installed. Stripe payments disabled.')
        return null
      })
  }

  return stripePromise
}

/**
 * Check if Stripe is configured
 * @returns {boolean} Whether Stripe key is present
 */
export function isStripeConfigured() {
  return Boolean(STRIPE_PUBLISHABLE_KEY)
}

/**
 * Format currency amount for display
 * @param {number} amount - Amount in cents
 * @param {string} currency - Currency code (default: 'usd')
 * @returns {string} Formatted price string
 */
export function formatPrice(amount, currency = 'usd') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount / 100)
}

/**
 * Format subscription interval for display
 * @param {string} interval - 'month' or 'year'
 * @param {number} intervalCount - Number of intervals
 * @returns {string} Formatted interval string
 */
export function formatInterval(interval, intervalCount = 1) {
  if (intervalCount === 1) {
    return interval === 'year' ? 'year' : 'month'
  }
  return `${intervalCount} ${interval}s`
}
