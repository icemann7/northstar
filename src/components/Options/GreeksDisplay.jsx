import { useMemo } from 'react'
import { Activity, TrendingUp, Clock, Gauge, Percent, Info } from 'lucide-react'

/**
 * Greeks Display Component
 *
 * Visualizes option Greeks with explanations and risk indicators.
 */
export default function GreeksDisplay({
  greeks = {},
  position = 'long',
  contracts = 1,
  showExplanations = true,
  compact = false,
}) {
  const { delta, gamma, theta, vega, rho } = greeks

  // Adjust Greeks for position and contracts
  const positionMultiplier = position === 'long' ? 1 : -1
  const totalMultiplier = positionMultiplier * contracts * 100 // 100 shares per contract

  const adjustedGreeks = useMemo(
    () => ({
      delta: (delta || 0) * totalMultiplier,
      gamma: (gamma || 0) * totalMultiplier,
      theta: (theta || 0) * totalMultiplier,
      vega: (vega || 0) * totalMultiplier,
      rho: (rho || 0) * totalMultiplier,
    }),
    [delta, gamma, theta, vega, rho, totalMultiplier]
  )

  // Greek explanations
  const explanations = {
    delta: {
      name: 'Delta',
      icon: TrendingUp,
      description: 'Change in option price for $1 move in underlying',
      interpretation:
        adjustedGreeks.delta >= 0
          ? `Position gains ~$${Math.abs(adjustedGreeks.delta).toFixed(0)} if underlying rises $1`
          : `Position loses ~$${Math.abs(adjustedGreeks.delta).toFixed(0)} if underlying rises $1`,
      color: adjustedGreeks.delta >= 0 ? 'var(--accent-success)' : 'var(--accent-red)',
    },
    gamma: {
      name: 'Gamma',
      icon: Activity,
      description: 'Rate of change in delta for $1 move in underlying',
      interpretation:
        adjustedGreeks.gamma >= 0
          ? 'Delta increases as underlying rises (convexity)'
          : 'Delta decreases as underlying rises (negative convexity)',
      color: adjustedGreeks.gamma >= 0 ? 'var(--accent-primary)' : 'var(--accent-orange)',
    },
    theta: {
      name: 'Theta',
      icon: Clock,
      description: 'Daily time decay of option value',
      interpretation:
        adjustedGreeks.theta < 0
          ? `Position loses ~$${Math.abs(adjustedGreeks.theta).toFixed(2)} per day`
          : `Position gains ~$${Math.abs(adjustedGreeks.theta).toFixed(2)} per day from time decay`,
      color: adjustedGreeks.theta >= 0 ? 'var(--accent-success)' : 'var(--accent-red)',
    },
    vega: {
      name: 'Vega',
      icon: Gauge,
      description: 'Change in option price for 1% move in volatility',
      interpretation:
        adjustedGreeks.vega >= 0
          ? `Position gains ~$${Math.abs(adjustedGreeks.vega).toFixed(2)} if volatility rises 1%`
          : `Position loses ~$${Math.abs(adjustedGreeks.vega).toFixed(2)} if volatility rises 1%`,
      color: adjustedGreeks.vega >= 0 ? 'var(--accent-purple)' : 'var(--accent-orange)',
    },
    rho: {
      name: 'Rho',
      icon: Percent,
      description: 'Change in option price for 1% move in interest rates',
      interpretation: `Position changes ~$${Math.abs(adjustedGreeks.rho).toFixed(2)} if rates move 1%`,
      color: 'var(--text-secondary)',
    },
  }

  // Calculate risk metrics
  const riskMetrics = useMemo(() => {
    const absTheta = Math.abs(adjustedGreeks.theta)
    const absGamma = Math.abs(adjustedGreeks.gamma)

    // Theta/Gamma ratio (higher = more time decay relative to gamma benefit)
    const thetaGammaRatio = absGamma > 0 ? absTheta / absGamma : 0

    // Days to breakeven from theta (if gamma positive)
    const daysToBreakeven =
      absTheta > 0 && absGamma > 0 ? Math.sqrt((2 * absTheta) / absGamma) : null

    return {
      thetaGammaRatio: thetaGammaRatio.toFixed(2),
      daysToBreakeven: daysToBreakeven ? daysToBreakeven.toFixed(1) : null,
      isLongVol: adjustedGreeks.vega > 0,
      isLongGamma: adjustedGreeks.gamma > 0,
      isPayingTheta: adjustedGreeks.theta < 0,
    }
  }, [adjustedGreeks])

  if (compact) {
    return (
      <div className="greeks-compact">
        <div className="greek-pill delta" style={{ color: explanations.delta.color }}>
          Δ {adjustedGreeks.delta.toFixed(0)}
        </div>
        <div className="greek-pill gamma" style={{ color: explanations.gamma.color }}>
          Γ {adjustedGreeks.gamma.toFixed(2)}
        </div>
        <div className="greek-pill theta" style={{ color: explanations.theta.color }}>
          Θ {adjustedGreeks.theta.toFixed(2)}
        </div>
        <div className="greek-pill vega" style={{ color: explanations.vega.color }}>
          V {adjustedGreeks.vega.toFixed(2)}
        </div>
      </div>
    )
  }

  return (
    <div className="greeks-display">
      <div className="greeks-header">
        <h4>Position Greeks</h4>
        <span className="position-info">
          {contracts} contract{contracts > 1 ? 's' : ''} • {position}
        </span>
      </div>

      <div className="greeks-grid">
        {Object.entries(explanations).map(([key, info]) => {
          const Icon = info.icon
          const value = adjustedGreeks[key]

          return (
            <div key={key} className="greek-card">
              <div className="greek-header">
                <Icon size={16} style={{ color: info.color }} />
                <span className="greek-name">{info.name}</span>
              </div>
              <div className="greek-value" style={{ color: info.color }}>
                {key === 'delta'
                  ? value.toFixed(0)
                  : key === 'gamma'
                    ? value.toFixed(4)
                    : value.toFixed(2)}
              </div>
              {showExplanations && (
                <>
                  <div className="greek-description">{info.description}</div>
                  <div className="greek-interpretation">{info.interpretation}</div>
                </>
              )}
            </div>
          )
        })}
      </div>

      {/* Risk Summary */}
      <div className="risk-summary">
        <h4>Risk Profile</h4>
        <div className="risk-badges">
          {riskMetrics.isLongGamma && (
            <span className="risk-badge positive">
              <Activity size={12} />
              Long Gamma
            </span>
          )}
          {!riskMetrics.isLongGamma && (
            <span className="risk-badge negative">
              <Activity size={12} />
              Short Gamma
            </span>
          )}
          {riskMetrics.isLongVol && (
            <span className="risk-badge positive">
              <Gauge size={12} />
              Long Volatility
            </span>
          )}
          {!riskMetrics.isLongVol && (
            <span className="risk-badge negative">
              <Gauge size={12} />
              Short Volatility
            </span>
          )}
          {riskMetrics.isPayingTheta && (
            <span className="risk-badge warning">
              <Clock size={12} />
              Paying Theta
            </span>
          )}
          {!riskMetrics.isPayingTheta && (
            <span className="risk-badge positive">
              <Clock size={12} />
              Collecting Theta
            </span>
          )}
        </div>

        {riskMetrics.daysToBreakeven && (
          <div className="breakeven-info">
            <Info size={14} />
            <span>
              Underlying needs to move ~$
              {Math.sqrt(2 * Math.abs(adjustedGreeks.theta / adjustedGreeks.gamma)).toFixed(2)} to
              offset daily theta decay
            </span>
          </div>
        )}
      </div>

      {/* Visual Risk Meter */}
      <div className="risk-meter">
        <h4>Directional Exposure</h4>
        <div className="meter-container">
          <div className="meter-labels">
            <span>Bearish</span>
            <span>Neutral</span>
            <span>Bullish</span>
          </div>
          <div className="meter-bar">
            <div
              className="meter-indicator"
              style={{
                left: `${Math.min(100, Math.max(0, 50 + (adjustedGreeks.delta / 100) * 50))}%`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Greeks Summary for multiple positions
 */
export function GreeksSummary({ positions = [] }) {
  const totalGreeks = useMemo(() => {
    const totals = { delta: 0, gamma: 0, theta: 0, vega: 0, rho: 0 }

    for (const pos of positions) {
      const multiplier = (pos.position === 'long' ? 1 : -1) * (pos.contracts || 1) * 100
      if (pos.greeks) {
        totals.delta += (pos.greeks.delta || 0) * multiplier
        totals.gamma += (pos.greeks.gamma || 0) * multiplier
        totals.theta += (pos.greeks.theta || 0) * multiplier
        totals.vega += (pos.greeks.vega || 0) * multiplier
        totals.rho += (pos.greeks.rho || 0) * multiplier
      }
    }

    return totals
  }, [positions])

  if (positions.length === 0) {
    return null
  }

  return (
    <div className="greeks-summary">
      <h4>Portfolio Greeks</h4>
      <div className="summary-row">
        <div className="summary-item">
          <span className="label">Net Delta</span>
          <span className={`value ${totalGreeks.delta >= 0 ? 'positive' : 'negative'}`}>
            {totalGreeks.delta.toFixed(0)}
          </span>
        </div>
        <div className="summary-item">
          <span className="label">Net Gamma</span>
          <span className={`value ${totalGreeks.gamma >= 0 ? 'positive' : 'negative'}`}>
            {totalGreeks.gamma.toFixed(2)}
          </span>
        </div>
        <div className="summary-item">
          <span className="label">Net Theta</span>
          <span className={`value ${totalGreeks.theta >= 0 ? 'positive' : 'negative'}`}>
            ${totalGreeks.theta.toFixed(2)}/day
          </span>
        </div>
        <div className="summary-item">
          <span className="label">Net Vega</span>
          <span className={`value ${totalGreeks.vega >= 0 ? 'positive' : 'negative'}`}>
            ${totalGreeks.vega.toFixed(2)}
          </span>
        </div>
      </div>
    </div>
  )
}
