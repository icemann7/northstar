/**
 * Billing & Plan Page
 *
 * Subscription management, usage stats, and plan comparison.
 * Stripe integration is placeholder - "Coming Soon" for now.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CreditCard,
  Zap,
  TrendingUp,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Crown,
  Sparkles,
  Building,
  ChevronRight,
  FileText,
} from 'lucide-react'
import Card from '../components/common/Card'
import { useAuth } from '../contexts/AuthContext'
import { useSubscription, PLANS } from '../contexts/SubscriptionContext'

const planDetails = {
  [PLANS.FREE]: {
    name: 'Free',
    icon: Sparkles,
    color: 'var(--text-secondary)',
    price: 0,
    features: [
      '5 backtests per month',
      '3 custom strategies',
      'Basic indicators',
      'Community support',
    ],
  },
  [PLANS.PRO]: {
    name: 'Pro',
    icon: Crown,
    color: 'var(--accent-primary)',
    price: 29,
    features: [
      'Unlimited backtests',
      'Unlimited strategies',
      'Advanced indicators',
      'Walk-forward validation',
      'Monte Carlo simulation',
      'Priority support',
    ],
  },
  [PLANS.ENTERPRISE]: {
    name: 'Enterprise',
    icon: Building,
    color: 'var(--accent-success)',
    price: 99,
    features: [
      'Everything in Pro',
      'Custom integrations',
      'Team collaboration',
      'Dedicated support',
      'SLA guarantee',
    ],
  },
}

function Billing() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const {
    plan,
    status: _status,
    periodEnd,
    isActive,
    isPro: _isPro,
    isEnterprise: _isEnterprise,
    tier: _tier,
    usage,
    isConfigured: _isConfigured,
    getLimit,
    isWithinLimit: _isWithinLimit,
  } = useSubscription()
  const [expandedFaq, setExpandedFaq] = useState(null)

  const currentPlanDetails = planDetails[plan] || planDetails[PLANS.FREE]
  const CurrentPlanIcon = currentPlanDetails.icon

  // Calculate usage percentages
  const backtestLimit = getLimit('backtests_per_month')
  const backtestsUsed = usage.backtestsThisMonth || 0
  const backtestPercent =
    backtestLimit > 0 ? Math.min((backtestsUsed / backtestLimit) * 100, 100) : 0

  const strategyLimit = getLimit('custom_strategies')
  const strategiesUsed = usage.customStrategies || 0
  const strategyPercent =
    strategyLimit > 0 ? Math.min((strategiesUsed / strategyLimit) * 100, 100) : 0

  const formatDate = dateStr => {
    if (!dateStr) return 'N/A'
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const faqs = [
    {
      q: 'How do I upgrade my plan?',
      a: 'Stripe integration is coming soon. Currently all users have access to Free tier features.',
    },
    {
      q: 'What happens when I hit my backtest limit?',
      a: 'You can still view your existing backtests, but you will not be able to run new ones until the next billing cycle or you upgrade.',
    },
    {
      q: 'Can I cancel anytime?',
      a: 'Yes, you can cancel your subscription at any time. You will retain access until the end of your billing period.',
    },
  ]

  // Show sign-in prompt if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="settings-page">
        <div className="settings-header">
          <h1>Billing & Plan</h1>
          <p>Manage your subscription and view usage</p>
        </div>

        <div className="settings-content">
          <Card>
            <Card.Body>
              <div className="settings-auth-prompt">
                <CreditCard size={48} />
                <h2>Sign in Required</h2>
                <p>Please sign in to view your billing information.</p>
              </div>
            </Card.Body>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="settings-page billing-page">
      <div className="settings-header">
        <h1>Billing & Plan</h1>
        <p>Manage your subscription and view usage</p>
      </div>

      <div className="settings-content">
        {/* Current Plan Card */}
        <Card className="current-plan-card">
          <Card.Body>
            <div className="plan-header">
              <div className="plan-icon" style={{ color: currentPlanDetails.color }}>
                <CurrentPlanIcon size={32} />
              </div>
              <div className="plan-info">
                <h2>{currentPlanDetails.name} Plan</h2>
                <div className="plan-meta">
                  <span className={`plan-status ${isActive ? 'active' : 'inactive'}`}>
                    {isActive ? (
                      <>
                        <CheckCircle size={14} /> Active
                      </>
                    ) : (
                      <>
                        <XCircle size={14} /> Inactive
                      </>
                    )}
                  </span>
                  {periodEnd && isActive && (
                    <span className="plan-renewal">
                      <Clock size={14} /> Renews {formatDate(periodEnd)}
                    </span>
                  )}
                </div>
              </div>
              <div className="plan-price">
                <span className="price-amount">${currentPlanDetails.price}</span>
                <span className="price-interval">/month</span>
              </div>
            </div>

            <div className="plan-actions">
              <button className="btn btn-primary" disabled>
                <CreditCard size={16} />
                Manage Billing
                <span className="btn-badge">Coming Soon</span>
              </button>
              {plan === PLANS.FREE && (
                <button className="btn btn-secondary" onClick={() => navigate('/pricing')}>
                  <Zap size={16} />
                  View Plans
                </button>
              )}
            </div>
          </Card.Body>
        </Card>

        {/* Usage Stats */}
        <Card>
          <Card.Header title="Usage This Month" icon={TrendingUp} />
          <Card.Body>
            <div className="usage-stats">
              <div className="usage-item">
                <div className="usage-header">
                  <span className="usage-label">Backtests</span>
                  <span className="usage-count">
                    {backtestsUsed} / {backtestLimit === Infinity ? 'Unlimited' : backtestLimit}
                  </span>
                </div>
                <div className="usage-bar">
                  <div
                    className={`usage-bar-fill ${backtestPercent >= 90 ? 'warning' : ''}`}
                    style={{ width: `${backtestPercent}%` }}
                  />
                </div>
                {backtestPercent >= 90 && (
                  <span className="usage-warning">
                    <AlertTriangle size={12} /> Approaching limit
                  </span>
                )}
              </div>

              <div className="usage-item">
                <div className="usage-header">
                  <span className="usage-label">Custom Strategies</span>
                  <span className="usage-count">
                    {strategiesUsed} / {strategyLimit === Infinity ? 'Unlimited' : strategyLimit}
                  </span>
                </div>
                <div className="usage-bar">
                  <div
                    className={`usage-bar-fill ${strategyPercent >= 90 ? 'warning' : ''}`}
                    style={{ width: `${strategyPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </Card.Body>
        </Card>

        {/* Plan Comparison */}
        <Card>
          <Card.Header
            title="Compare Plans"
            icon={Sparkles}
            actions={
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('/pricing')}>
                View Full Details
                <ChevronRight size={14} />
              </button>
            }
          />
          <Card.Body className="no-padding">
            <div className="plan-comparison">
              {Object.entries(planDetails).map(([planKey, details]) => {
                const Icon = details.icon
                const isCurrent = planKey === plan
                return (
                  <div key={planKey} className={`plan-column ${isCurrent ? 'current' : ''}`}>
                    <div className="plan-column-header">
                      <Icon size={20} style={{ color: details.color }} />
                      <span className="plan-column-name">{details.name}</span>
                      {isCurrent && <span className="current-badge">Current</span>}
                    </div>
                    <div className="plan-column-price">
                      ${details.price}
                      <span>/mo</span>
                    </div>
                    <ul className="plan-column-features">
                      {details.features.map((feature, i) => (
                        <li key={i}>
                          <CheckCircle size={14} />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
            </div>
          </Card.Body>
        </Card>

        {/* Billing History */}
        <Card>
          <Card.Header title="Billing History" icon={FileText} />
          <Card.Body>
            <div className="billing-history-placeholder">
              <FileText size={32} />
              <p>No billing history yet</p>
              <span>Your invoices will appear here once you upgrade to a paid plan.</span>
            </div>
          </Card.Body>
        </Card>

        {/* FAQ */}
        <Card>
          <Card.Header title="Frequently Asked Questions" icon={AlertTriangle} />
          <Card.Body>
            <div className="billing-faq">
              {faqs.map((faq, i) => (
                <div key={i} className={`faq-item ${expandedFaq === i ? 'expanded' : ''}`}>
                  <button
                    className="faq-question"
                    onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                  >
                    {faq.q}
                    <ChevronRight size={16} className="faq-chevron" />
                  </button>
                  {expandedFaq === i && <p className="faq-answer">{faq.a}</p>}
                </div>
              ))}
            </div>
          </Card.Body>
        </Card>
      </div>
    </div>
  )
}

export default Billing
