/**
 * Feature Gate Component
 *
 * Wraps features that require specific subscription plans.
 * Shows upgrade prompt when user doesn't have access.
 */

import { Link } from 'react-router-dom'
import { Lock, Zap, ArrowRight } from 'lucide-react'
import { useSubscription, PLANS } from '../../contexts/SubscriptionContext'
import { getPricingTier } from '../../services/stripe/pricing'
import './FeatureGate.css'

/**
 * Plan display names
 */
const PLAN_NAMES = {
  [PLANS.FREE]: 'Free',
  [PLANS.PRO]: 'Pro',
  [PLANS.ENTERPRISE]: 'Enterprise',
}

/**
 * Feature Gate Overlay
 * Shows when user doesn't have access
 */
function UpgradeOverlay({ requiredPlan, featureName, compact }) {
  const _tier = getPricingTier(requiredPlan)
  const planName = PLAN_NAMES[requiredPlan] || 'Pro'

  if (compact) {
    return (
      <div className="feature-gate__overlay feature-gate__overlay--compact">
        <Lock size={14} />
        <span>{planName}</span>
      </div>
    )
  }

  return (
    <div className="feature-gate__overlay">
      <div className="feature-gate__content">
        <div className="feature-gate__icon">
          <Lock size={24} />
        </div>
        <h4 className="feature-gate__title">
          {featureName || 'This feature'} requires {planName}
        </h4>
        <p className="feature-gate__description">
          Upgrade to {planName} to unlock {featureName?.toLowerCase() || 'this feature'} and more.
        </p>
        <Link to="/pricing" className="feature-gate__cta">
          <Zap size={16} />
          Upgrade to {planName}
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  )
}

/**
 * Feature Gate Component
 *
 * @param {object} props
 * @param {string} props.feature - Feature key to check
 * @param {string} props.requiredPlan - Minimum plan required (alternative to feature)
 * @param {string} props.featureName - Human-readable feature name for display
 * @param {React.ReactNode} props.children - Content to show if allowed
 * @param {React.ReactNode} props.fallback - Content to show if blocked (optional)
 * @param {boolean} props.blur - Apply blur effect when blocked (default: true)
 * @param {boolean} props.compact - Use compact overlay style
 * @param {boolean} props.hideIfBlocked - Completely hide content if blocked
 */
export default function FeatureGate({
  feature,
  requiredPlan,
  featureName,
  children,
  fallback,
  blur = true,
  compact = false,
  hideIfBlocked = false,
}) {
  const { canUseFeature, getRequiredPlan, plan } = useSubscription()

  // Determine if user has access
  let hasAccess = true
  let minRequiredPlan = requiredPlan

  if (feature) {
    hasAccess = canUseFeature(feature)
    if (!hasAccess) {
      minRequiredPlan = getRequiredPlan(feature)
    }
  } else if (requiredPlan) {
    // Check if current plan meets requirement
    const planOrder = [PLANS.FREE, PLANS.PRO, PLANS.ENTERPRISE]
    const currentIndex = planOrder.indexOf(plan)
    const requiredIndex = planOrder.indexOf(requiredPlan)
    hasAccess = currentIndex >= requiredIndex
  }

  // User has access - render children normally
  if (hasAccess) {
    return children
  }

  // User blocked - show fallback or overlay
  if (hideIfBlocked) {
    return fallback || null
  }

  if (fallback) {
    return fallback
  }

  // Show gated content with overlay
  return (
    <div className={`feature-gate ${blur ? 'feature-gate--blur' : ''}`}>
      <div className="feature-gate__children" aria-hidden="true">
        {children}
      </div>
      <UpgradeOverlay requiredPlan={minRequiredPlan} featureName={featureName} compact={compact} />
    </div>
  )
}

/**
 * Simple inline badge for gated features
 */
export function ProBadge({ plan = PLANS.PRO }) {
  const planName = PLAN_NAMES[plan] || 'Pro'
  return (
    <span className="pro-badge">
      <Zap size={12} />
      {planName}
    </span>
  )
}

/**
 * Usage limit indicator
 */
export function UsageIndicator({ used, limit, label }) {
  const { plan: _plan } = useSubscription()
  const isUnlimited = limit === Infinity
  const percentage = isUnlimited ? 0 : (used / limit) * 100
  const isNearLimit = percentage >= 80
  const isAtLimit = percentage >= 100

  return (
    <div
      className={`usage-indicator ${isAtLimit ? 'usage-indicator--limit' : isNearLimit ? 'usage-indicator--warning' : ''}`}
    >
      <div className="usage-indicator__header">
        <span className="usage-indicator__label">{label}</span>
        <span className="usage-indicator__count">
          {used} / {isUnlimited ? '∞' : limit}
        </span>
      </div>
      {!isUnlimited && (
        <div className="usage-indicator__bar">
          <div
            className="usage-indicator__fill"
            style={{ width: `${Math.min(percentage, 100)}%` }}
          />
        </div>
      )}
      {isAtLimit && (
        <Link to="/pricing" className="usage-indicator__upgrade">
          Upgrade for more
        </Link>
      )}
    </div>
  )
}
