/**
 * Stripe Checkout Service
 *
 * Handles checkout sessions, billing portal, and subscription management.
 * Uses Supabase Edge Functions for server-side Stripe operations.
 */

import { getStripe, isStripeConfigured } from './client'
import { getStripePriceId, PLANS } from './pricing'
import { getSupabaseClientAsync } from '../supabase/client'

/**
 * Supabase Edge Function endpoints
 */
const EDGE_FUNCTION_BASE = import.meta.env.VITE_SUPABASE_URL
  ? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`
  : null

/**
 * Create a Stripe Checkout session and redirect to payment page
 *
 * @param {object} options - Checkout options
 * @param {string} options.plan - Plan ID ('pro' or 'enterprise')
 * @param {string} options.interval - Billing interval ('monthly' or 'yearly')
 * @param {string} options.successUrl - URL to redirect after success
 * @param {string} options.cancelUrl - URL to redirect if cancelled
 * @returns {Promise<void>}
 */
export async function createCheckoutSession({
  plan,
  interval = 'monthly',
  successUrl = `${window.location.origin}/dashboard?checkout=success`,
  cancelUrl = `${window.location.origin}/pricing?checkout=cancelled`,
}) {
  if (!isStripeConfigured()) {
    throw new Error('Stripe is not configured. Please add VITE_STRIPE_PUBLISHABLE_KEY to .env')
  }

  if (plan === PLANS.FREE) {
    throw new Error('Cannot create checkout for free plan')
  }

  const priceId = getStripePriceId(plan, interval)
  if (!priceId) {
    throw new Error(`Invalid plan or interval: ${plan}/${interval}`)
  }

  // Get current user for customer association
  const supabase = await getSupabaseClientAsync()
  if (!supabase) {
    throw new Error('Supabase not configured')
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    throw new Error('Must be logged in to subscribe')
  }

  // Call Edge Function to create checkout session
  const response = await fetch(`${EDGE_FUNCTION_BASE}/stripe-create-checkout`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
    },
    body: JSON.stringify({
      priceId,
      successUrl,
      cancelUrl,
      customerEmail: user.email,
      userId: user.id,
    }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || 'Failed to create checkout session')
  }

  const { sessionId } = await response.json()

  // Redirect to Stripe Checkout
  const stripe = await getStripe()
  if (!stripe) {
    throw new Error('Failed to load Stripe')
  }

  const { error } = await stripe.redirectToCheckout({ sessionId })
  if (error) {
    throw new Error(error.message)
  }
}

/**
 * Open Stripe Customer Portal for subscription management
 *
 * Allows customers to:
 * - Update payment method
 * - View billing history
 * - Cancel subscription
 * - Change plans
 *
 * @param {string} returnUrl - URL to return to after portal
 * @returns {Promise<void>}
 */
export async function openBillingPortal(returnUrl = window.location.href) {
  if (!isStripeConfigured()) {
    throw new Error('Stripe is not configured')
  }

  const supabase = await getSupabaseClientAsync()
  if (!supabase) {
    throw new Error('Supabase not configured')
  }

  const {
    data: { session },
    error: authError,
  } = await supabase.auth.getSession()
  if (authError || !session) {
    throw new Error('Must be logged in to access billing')
  }

  // Call Edge Function to create portal session
  const response = await fetch(`${EDGE_FUNCTION_BASE}/stripe-billing-portal`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ returnUrl }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || 'Failed to open billing portal')
  }

  const { url } = await response.json()

  // Redirect to billing portal
  window.location.href = url
}

/**
 * Get current subscription status from Supabase profile
 *
 * @returns {Promise<object>} Subscription status
 */
export async function getSubscriptionStatus() {
  const supabase = await getSupabaseClientAsync()
  if (!supabase) {
    return {
      plan: PLANS.FREE,
      status: 'inactive',
      periodEnd: null,
      stripeCustomerId: null,
    }
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    return {
      plan: PLANS.FREE,
      status: 'inactive',
      periodEnd: null,
      stripeCustomerId: null,
    }
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('plan, subscription_status, subscription_period_end, stripe_customer_id')
    .eq('id', user.id)
    .single()

  if (error || !profile) {
    return {
      plan: PLANS.FREE,
      status: 'inactive',
      periodEnd: null,
      stripeCustomerId: null,
    }
  }

  return {
    plan: profile.plan || PLANS.FREE,
    status: profile.subscription_status || 'inactive',
    periodEnd: profile.subscription_period_end ? new Date(profile.subscription_period_end) : null,
    stripeCustomerId: profile.stripe_customer_id,
  }
}

/**
 * Check if subscription is active (includes trialing)
 *
 * @param {string} status - Subscription status
 * @returns {boolean}
 */
export function isSubscriptionActive(status) {
  return ['active', 'trialing'].includes(status)
}

/**
 * Check if user has a paid subscription
 *
 * @param {string} plan - Plan ID
 * @param {string} status - Subscription status
 * @returns {boolean}
 */
export function isPaidSubscription(plan, status) {
  return plan !== PLANS.FREE && isSubscriptionActive(status)
}

/**
 * Handle checkout success
 * Called when user returns from successful Stripe checkout
 *
 * @returns {Promise<void>}
 */
export async function handleCheckoutSuccess() {
  // Refresh subscription status from database
  // The webhook should have already updated the profile
  const status = await getSubscriptionStatus()

  // Optionally track analytics event
  if (window.posthog && status.plan !== PLANS.FREE) {
    window.posthog.capture('subscription_started', {
      plan: status.plan,
    })
  }

  return status
}

/**
 * Cancel subscription (opens portal to cancellation flow)
 *
 * @returns {Promise<void>}
 */
export async function cancelSubscription() {
  // Stripe recommends using billing portal for cancellation
  // This provides a better UX and handles proration
  return openBillingPortal()
}
