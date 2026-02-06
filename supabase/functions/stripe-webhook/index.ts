/**
 * Stripe Webhook Handler
 *
 * Supabase Edge Function that processes Stripe webhook events
 * to keep subscription data in sync with the database.
 *
 * Deploy: supabase functions deploy stripe-webhook
 *
 * Environment variables required:
 * - STRIPE_SECRET_KEY: Stripe API secret key
 * - STRIPE_WEBHOOK_SECRET: Webhook signing secret from Stripe Dashboard
 * - SUPABASE_URL: Supabase project URL
 * - SUPABASE_SERVICE_ROLE_KEY: Service role key for database access
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import Stripe from 'https://esm.sh/stripe@14?target=deno'

// Initialize Stripe
const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  apiVersion: '2023-10-16',
  httpClient: Stripe.createFetchHttpClient()
})

// Webhook secret for signature verification
const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? ''

// Supabase client with service role for database operations
const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const supabase = createClient(supabaseUrl, supabaseServiceKey)

/**
 * Map Stripe subscription status to our status enum
 */
function mapSubscriptionStatus(stripeStatus: string): string {
  const statusMap: Record<string, string> = {
    active: 'active',
    trialing: 'trialing',
    past_due: 'past_due',
    canceled: 'canceled',
    unpaid: 'inactive',
    incomplete: 'inactive',
    incomplete_expired: 'inactive'
  }
  return statusMap[stripeStatus] || 'inactive'
}

/**
 * Get plan from Stripe price ID
 */
function getPlanFromPriceId(priceId: string): string {
  // TODO: Update these with actual Stripe price IDs after creating products
  const priceToplan: Record<string, string> = {
    price_pro_monthly: 'pro',
    price_pro_yearly: 'pro',
    price_enterprise_monthly: 'enterprise',
    price_enterprise_yearly: 'enterprise'
  }
  return priceToplan[priceId] || 'free'
}

/**
 * Update user subscription in database
 */
async function updateUserSubscription(
  customerId: string,
  subscriptionId: string | null,
  plan: string,
  status: string,
  periodEnd: Date | null
) {
  // Find user by Stripe customer ID
  const { data: profile, error: findError } = await supabase
    .from('profiles')
    .select('id')
    .eq('stripe_customer_id', customerId)
    .single()

  if (findError || !profile) {
    console.error('User not found for customer:', customerId)
    return
  }

  // Update subscription fields
  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      plan,
      subscription_status: status,
      subscription_id: subscriptionId,
      subscription_period_end: periodEnd?.toISOString() || null,
      updated_at: new Date().toISOString()
    })
    .eq('id', profile.id)

  if (updateError) {
    console.error('Failed to update subscription:', updateError)
    throw updateError
  }

  // Log event for audit trail
  await supabase.from('subscription_events').insert({
    user_id: profile.id,
    event_type: status === 'canceled' ? 'canceled' : 'updated',
    to_plan: plan,
    stripe_event_id: subscriptionId,
    metadata: { status, period_end: periodEnd?.toISOString() }
  })

  console.log(`Updated subscription for user ${profile.id}: ${plan} (${status})`)
}

/**
 * Handle subscription created/updated
 */
async function handleSubscriptionChange(subscription: Stripe.Subscription) {
  const customerId = subscription.customer as string
  const priceId = subscription.items.data[0]?.price.id || ''
  const plan = getPlanFromPriceId(priceId)
  const status = mapSubscriptionStatus(subscription.status)
  const periodEnd = new Date(subscription.current_period_end * 1000)

  await updateUserSubscription(customerId, subscription.id, plan, status, periodEnd)
}

/**
 * Handle subscription deleted
 */
async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  const customerId = subscription.customer as string

  await updateUserSubscription(customerId, null, 'free', 'inactive', null)
}

/**
 * Handle successful checkout session
 */
async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const customerId = session.customer as string
  const userId = session.client_reference_id || session.metadata?.userId

  if (!userId) {
    console.warn('No user ID in checkout session')
    return
  }

  // Link Stripe customer to user if not already linked
  const { error } = await supabase
    .from('profiles')
    .update({
      stripe_customer_id: customerId,
      updated_at: new Date().toISOString()
    })
    .eq('id', userId)

  if (error) {
    console.error('Failed to link customer:', error)
  }

  console.log(`Linked customer ${customerId} to user ${userId}`)
}

/**
 * Handle payment failure
 */
async function handlePaymentFailed(invoice: Stripe.Invoice) {
  const customerId = invoice.customer as string

  // Update status to past_due
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, plan')
    .eq('stripe_customer_id', customerId)
    .single()

  if (profile) {
    await supabase
      .from('profiles')
      .update({
        subscription_status: 'past_due',
        updated_at: new Date().toISOString()
      })
      .eq('id', profile.id)

    // Log event
    await supabase.from('subscription_events').insert({
      user_id: profile.id,
      event_type: 'payment_failed',
      to_plan: profile.plan,
      metadata: { invoice_id: invoice.id }
    })
  }

  console.log(`Payment failed for customer ${customerId}`)
}

/**
 * Main webhook handler
 */
serve(async (req: Request) => {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  try {
    // Get raw body for signature verification
    const body = await req.text()
    const signature = req.headers.get('stripe-signature')

    if (!signature) {
      return new Response('Missing signature', { status: 400 })
    }

    // Verify webhook signature
    let event: Stripe.Event
    try {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
    } catch (err) {
      console.error('Webhook signature verification failed:', err)
      return new Response('Invalid signature', { status: 400 })
    }

    // Handle the event
    console.log(`Processing event: ${event.type}`)

    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session)
        break

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await handleSubscriptionChange(event.data.object as Stripe.Subscription)
        break

      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription)
        break

      case 'invoice.payment_failed':
        await handlePaymentFailed(event.data.object as Stripe.Invoice)
        break

      case 'invoice.payment_succeeded':
        // Subscription updates are handled by subscription events
        console.log('Payment succeeded')
        break

      default:
        console.log(`Unhandled event type: ${event.type}`)
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    })
  } catch (error) {
    console.error('Webhook error:', error)
    return new Response(JSON.stringify({ error: 'Webhook handler failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }
})
