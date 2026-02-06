/**
 * Pricing Page
 *
 * Displays subscription plans with features and pricing.
 * Handles checkout flow for paid plans.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, X, Zap, Building2, Sparkles } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useSubscription, PLANS } from '../contexts/SubscriptionContext'
import { PRICING_TIERS, getAnnualSavings } from '../services/stripe/pricing'
import '../styles/pricing.css'

/**
 * Plan card icons
 */
const PLAN_ICONS = {
  [PLANS.FREE]: Sparkles,
  [PLANS.PRO]: Zap,
  [PLANS.ENTERPRISE]: Building2,
}

/**
 * Feature check/x icon
 */
function FeatureIcon({ included }) {
  return included ? (
    <Check className="feature-icon feature-icon--included" size={18} />
  ) : (
    <X className="feature-icon feature-icon--excluded" size={18} />
  )
}

/**
 * Individual pricing card
 */
function PricingCard({ plan, tier, isCurrentPlan, onSelect, interval, loading }) {
  const Icon = PLAN_ICONS[plan]
  const price = interval === 'yearly' ? tier.priceYearly / 12 : tier.priceMonthly
  const savings = getAnnualSavings(plan)

  return (
    <div
      className={`pricing-card ${tier.popular ? 'pricing-card--popular' : ''} ${isCurrentPlan ? 'pricing-card--current' : ''}`}
    >
      {tier.popular && <div className="pricing-card__badge">Most Popular</div>}

      <div className="pricing-card__header">
        <div className="pricing-card__icon">
          <Icon size={24} />
        </div>
        <h3 className="pricing-card__name">{tier.name}</h3>
        <p className="pricing-card__description">{tier.description}</p>
      </div>

      <div className="pricing-card__price">
        <span className="pricing-card__amount">${price === 0 ? '0' : price.toFixed(0)}</span>
        <span className="pricing-card__interval">{price > 0 ? '/month' : 'forever'}</span>
        {interval === 'yearly' && savings.percentSavings > 0 && (
          <span className="pricing-card__savings">Save {savings.percentSavings}%</span>
        )}
      </div>

      <ul className="pricing-card__features">
        {tier.features.map((feature, index) => (
          <li key={index} className="pricing-card__feature">
            <FeatureIcon included={true} />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <button
        className={`pricing-card__cta ${isCurrentPlan ? 'pricing-card__cta--current' : ''}`}
        onClick={() => onSelect(plan)}
        disabled={isCurrentPlan || loading}
      >
        {loading ? 'Processing...' : isCurrentPlan ? 'Current Plan' : tier.cta}
      </button>
    </div>
  )
}

/**
 * Billing interval toggle
 */
function IntervalToggle({ interval, onChange }) {
  return (
    <div className="interval-toggle">
      <button
        className={`interval-toggle__btn ${interval === 'monthly' ? 'interval-toggle__btn--active' : ''}`}
        onClick={() => onChange('monthly')}
      >
        Monthly
      </button>
      <button
        className={`interval-toggle__btn ${interval === 'yearly' ? 'interval-toggle__btn--active' : ''}`}
        onClick={() => onChange('yearly')}
      >
        Yearly
        <span className="interval-toggle__discount">-17%</span>
      </button>
    </div>
  )
}

/**
 * Feature comparison table
 */
function FeatureComparison() {
  const features = [
    { name: 'Backtests per month', free: '10', pro: '100', enterprise: 'Unlimited' },
    { name: 'Custom strategies', free: '3', pro: '20', enterprise: 'Unlimited' },
    { name: 'Historical data', free: '1 year', pro: '5 years', enterprise: '10 years' },
    { name: 'Benchmark comparison', free: true, pro: true, enterprise: true },
    { name: 'Walk-forward validation', free: false, pro: true, enterprise: true },
    { name: 'Monte Carlo simulation', free: false, pro: true, enterprise: true },
    { name: 'Export PDF reports', free: false, pro: true, enterprise: true },
    { name: 'Multi-asset portfolios', free: false, pro: true, enterprise: true },
    { name: 'API access', free: false, pro: false, enterprise: true },
    { name: 'Priority support', free: false, pro: false, enterprise: true },
  ]

  return (
    <div className="feature-comparison">
      <h3 className="feature-comparison__title">Compare Plans</h3>
      <table className="feature-comparison__table">
        <thead>
          <tr>
            <th>Feature</th>
            <th>Free</th>
            <th>Pro</th>
            <th>Enterprise</th>
          </tr>
        </thead>
        <tbody>
          {features.map((feature, index) => (
            <tr key={index}>
              <td>{feature.name}</td>
              <td>
                {typeof feature.free === 'boolean' ? (
                  <FeatureIcon included={feature.free} />
                ) : (
                  feature.free
                )}
              </td>
              <td>
                {typeof feature.pro === 'boolean' ? (
                  <FeatureIcon included={feature.pro} />
                ) : (
                  feature.pro
                )}
              </td>
              <td>
                {typeof feature.enterprise === 'boolean' ? (
                  <FeatureIcon included={feature.enterprise} />
                ) : (
                  feature.enterprise
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * FAQ Section
 */
function FAQ() {
  const faqs = [
    {
      question: 'Can I change plans later?',
      answer:
        "Yes! You can upgrade or downgrade your plan at any time. Changes take effect immediately, and we'll prorate any billing differences.",
    },
    {
      question: 'Is there a free trial?',
      answer:
        "Yes, Pro plans include a 14-day free trial. You won't be charged until the trial ends, and you can cancel anytime.",
    },
    {
      question: 'What payment methods do you accept?',
      answer:
        'We accept all major credit cards (Visa, Mastercard, American Express) through our secure payment processor, Stripe.',
    },
    {
      question: 'Can I get a refund?',
      answer:
        "We offer a 30-day money-back guarantee. If you're not satisfied, contact us for a full refund.",
    },
  ]

  return (
    <div className="pricing-faq">
      <h3 className="pricing-faq__title">Frequently Asked Questions</h3>
      <div className="pricing-faq__list">
        {faqs.map((faq, index) => (
          <div key={index} className="pricing-faq__item">
            <h4 className="pricing-faq__question">{faq.question}</h4>
            <p className="pricing-faq__answer">{faq.answer}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Pricing Page Component
 */
export default function Pricing() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { plan: currentPlan, subscribe, isConfigured } = useSubscription()

  const [interval, setInterval] = useState('monthly')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleSelectPlan = async plan => {
    setError(null)

    // Free plan - just redirect to dashboard
    if (plan === PLANS.FREE) {
      navigate('/dashboard')
      return
    }

    // Require login for paid plans
    if (!isAuthenticated) {
      navigate('/login', { state: { returnTo: '/pricing', selectedPlan: plan } })
      return
    }

    // Check if Stripe is configured
    if (!isConfigured) {
      setError('Payment system is not configured. Please contact support.')
      return
    }

    // Start checkout
    setLoading(true)
    try {
      await subscribe(plan, interval)
    } catch (err) {
      console.error('Checkout failed:', err)
      setError(err.message || 'Failed to start checkout. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="pricing-page">
      <div className="pricing-page__header">
        <h1 className="pricing-page__title">Choose Your Plan</h1>
        <p className="pricing-page__subtitle">
          Start free and scale as you grow. All plans include a 14-day free trial.
        </p>
        <IntervalToggle interval={interval} onChange={setInterval} />
      </div>

      {error && <div className="pricing-page__error">{error}</div>}

      <div className="pricing-cards">
        {Object.entries(PRICING_TIERS).map(([plan, tier]) => (
          <PricingCard
            key={plan}
            plan={plan}
            tier={tier}
            isCurrentPlan={plan === currentPlan}
            onSelect={handleSelectPlan}
            interval={interval}
            loading={loading}
          />
        ))}
      </div>

      <FeatureComparison />
      <FAQ />

      <div className="pricing-page__footer">
        <p>
          Need a custom plan for your team? <a href="mailto:sales@northstar.app">Contact sales</a>
        </p>
      </div>
    </div>
  )
}
