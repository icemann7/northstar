/**
 * RiskParityChart Component
 *
 * Displays risk parity analysis including:
 * - Allocation weights from different methods
 * - Risk contribution breakdown
 * - Portfolio volatility comparison
 */

import { Shield, TrendingDown, Info, BarChart2 } from 'lucide-react'
import Card from '../common/Card'

// Colors for different assets
const ASSET_COLORS = [
  '#3b82f6', // blue
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ef4444', // red
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#84cc16', // lime
  '#f97316', // orange
  '#6366f1', // indigo
]

/**
 * Format percentage with sign
 */
function formatPercent(value, decimals = 1) {
  if (value === undefined || value === null || isNaN(value)) return 'N/A'
  return `${value.toFixed(decimals)}%`
}

/**
 * Horizontal bar for weight visualization
 */
function WeightBar({ weight, color, maxWeight = 100 }) {
  const widthPercent = Math.min((weight / maxWeight) * 100, 100)
  return (
    <div className="weight-bar-container">
      <div
        className="weight-bar-fill"
        style={{
          width: `${widthPercent}%`,
          backgroundColor: color,
        }}
      />
    </div>
  )
}

/**
 * Single allocation method display
 */
function AllocationMethod({ title, description, weights, assetNames, portfolioVol }) {
  if (!weights || weights.length === 0) return null

  const maxWeight = Math.max(...weights)

  return (
    <div className="allocation-method">
      <div className="method-header">
        <h4>{title}</h4>
        {portfolioVol !== undefined && (
          <span className="portfolio-vol">
            <TrendingDown size={12} />
            Vol: {formatPercent(portfolioVol)}
          </span>
        )}
      </div>
      {description && <p className="method-description">{description}</p>}

      <div className="weights-list">
        {assetNames.map((name, i) => (
          <div key={name} className="weight-row">
            <div className="weight-label">
              <span
                className="color-dot"
                style={{ backgroundColor: ASSET_COLORS[i % ASSET_COLORS.length] }}
              />
              <span className="asset-name">{name}</span>
            </div>
            <div className="weight-value">
              <WeightBar
                weight={weights[i]}
                color={ASSET_COLORS[i % ASSET_COLORS.length]}
                maxWeight={maxWeight}
              />
              <span className="weight-percent">{formatPercent(weights[i])}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Risk contribution pie chart (simplified SVG)
 */
function RiskPieChart({ contributions, assetNames }) {
  if (!contributions || contributions.length === 0) return null

  const total = contributions.reduce((sum, c) => sum + c, 0)
  let currentAngle = 0

  const slices = contributions.map((contrib, i) => {
    const percentage = (contrib / total) * 100
    const angle = (percentage / 100) * 360
    const startAngle = currentAngle
    currentAngle += angle

    // Calculate path for pie slice
    const startRad = (startAngle - 90) * (Math.PI / 180)
    const endRad = (startAngle + angle - 90) * (Math.PI / 180)
    const x1 = 50 + 40 * Math.cos(startRad)
    const y1 = 50 + 40 * Math.sin(startRad)
    const x2 = 50 + 40 * Math.cos(endRad)
    const y2 = 50 + 40 * Math.sin(endRad)
    const largeArc = angle > 180 ? 1 : 0

    return {
      path: `M 50 50 L ${x1} ${y1} A 40 40 0 ${largeArc} 1 ${x2} ${y2} Z`,
      color: ASSET_COLORS[i % ASSET_COLORS.length],
      name: assetNames[i],
      percentage,
    }
  })

  return (
    <div className="risk-pie-chart">
      <svg viewBox="0 0 100 100" className="pie-svg">
        {slices.map((slice, i) => (
          <path
            key={i}
            d={slice.path}
            fill={slice.color}
            stroke="var(--bg-primary)"
            strokeWidth="1"
          />
        ))}
      </svg>
      <div className="pie-legend">
        {slices.map((slice, i) => (
          <div key={i} className="legend-item">
            <span className="legend-color" style={{ backgroundColor: slice.color }} />
            <span className="legend-name">{slice.name}</span>
            <span className="legend-value">{formatPercent(slice.percentage)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Main RiskParityChart component
 */
export default function RiskParityChart({ riskParityAnalysis, assetNames = [] }) {
  if (!riskParityAnalysis) {
    return (
      <Card className="risk-parity-chart empty">
        <div className="empty-state">
          <Shield size={32} />
          <p>Risk parity analysis requires multiple assets</p>
          <span className="hint">
            Add more symbols to your backtest to see allocation recommendations
          </span>
        </div>
      </Card>
    )
  }

  // Service returns allocations nested: { allocations: { inverseVolatility, ... }, assetVolatilities, ... }
  // Support both flat (legacy) and nested structures
  const {
    allocations,
    assetVolatilities,
    // correlationMatrix kept for API compatibility
    correlationMatrix: _correlationMatrix,
  } = riskParityAnalysis

  const {
    inverseVolatility: ivRaw,
    equalRiskContribution: ercRaw,
    maximumDiversification: mdRaw,
    minimumVariance: mvRaw,
  } = allocations || riskParityAnalysis

  // Convert weights from object → array (service returns {AAPL: 25.5, ...}, component expects [25.5, ...])
  const toArrayWeights = alloc => {
    if (!alloc) return null
    const w = alloc.weights
    return { ...alloc, weights: Array.isArray(w) ? w : Object.values(w) }
  }
  const inverseVolatility = toArrayWeights(ivRaw)
  const equalRiskContribution = toArrayWeights(ercRaw)
  const maximumDiversification = toArrayWeights(mdRaw)
  const minimumVariance = toArrayWeights(mvRaw)

  // Use provided asset names or generate defaults
  const names =
    assetNames.length > 0
      ? assetNames
      : (inverseVolatility?.weights || []).map((_, i) => `Asset ${i + 1}`)

  return (
    <div className="risk-parity-chart">
      {/* Header */}
      <div className="risk-parity-header">
        <div className="header-title">
          <Shield size={20} />
          <h3>Risk Parity Allocation</h3>
        </div>
        <div className="header-info">
          <Info size={14} />
          <span>Optimal weights for balanced risk contribution</span>
        </div>
      </div>

      {/* Asset Volatilities */}
      {assetVolatilities && assetVolatilities.length > 0 && (
        <Card className="volatility-section">
          <h4>
            <TrendingDown size={16} />
            Individual Asset Volatilities
          </h4>
          <p className="method-description">Annualized standard deviation of returns</p>
          <div className="volatility-grid">
            {names.map((name, i) => (
              <div key={name} className="volatility-item">
                <span
                  className="color-dot"
                  style={{ backgroundColor: ASSET_COLORS[i % ASSET_COLORS.length] }}
                />
                <span className="asset-name">{name}</span>
                <span className="volatility-value">{formatPercent(assetVolatilities[i])}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Allocation Methods Grid */}
      <div className="allocation-methods-grid">
        {/* Inverse Volatility */}
        {inverseVolatility && (
          <Card className="method-card">
            <AllocationMethod
              title="Inverse Volatility"
              description="Weight inversely proportional to volatility"
              weights={inverseVolatility.weights}
              assetNames={names}
              portfolioVol={inverseVolatility.portfolioVolatility}
            />
          </Card>
        )}

        {/* Equal Risk Contribution */}
        {equalRiskContribution && (
          <Card className="method-card recommended">
            <div className="recommended-badge">Recommended</div>
            <AllocationMethod
              title="Equal Risk Contribution"
              description="Each asset contributes equally to portfolio risk"
              weights={equalRiskContribution.weights}
              assetNames={names}
              portfolioVol={equalRiskContribution.portfolioVolatility}
            />
            {equalRiskContribution.riskContributions && (
              <div className="risk-contributions">
                <h5>Risk Contributions</h5>
                <RiskPieChart
                  contributions={equalRiskContribution.riskContributions}
                  assetNames={names}
                />
              </div>
            )}
          </Card>
        )}

        {/* Minimum Variance */}
        {minimumVariance && (
          <Card className="method-card">
            <AllocationMethod
              title="Minimum Variance"
              description="Minimizes total portfolio volatility"
              weights={minimumVariance.weights}
              assetNames={names}
              portfolioVol={minimumVariance.portfolioVolatility}
            />
          </Card>
        )}

        {/* Maximum Diversification */}
        {maximumDiversification && (
          <Card className="method-card">
            <AllocationMethod
              title="Maximum Diversification"
              description="Maximizes diversification ratio"
              weights={maximumDiversification.weights}
              assetNames={names}
              portfolioVol={maximumDiversification.portfolioVolatility}
            />
            {maximumDiversification.diversificationRatio && (
              <div className="diversification-ratio">
                <span className="ratio-label">Diversification Ratio</span>
                <span className="ratio-value">
                  {maximumDiversification.diversificationRatio.toFixed(2)}x
                </span>
              </div>
            )}
          </Card>
        )}
      </div>

      {/* Comparison Table */}
      <Card className="comparison-table-section">
        <h4>
          <BarChart2 size={16} />
          Method Comparison
        </h4>
        <div className="comparison-table">
          <div className="table-header">
            <span>Method</span>
            <span>Portfolio Vol</span>
            {names.map(name => (
              <span key={name}>{name}</span>
            ))}
          </div>

          {inverseVolatility && (
            <div className="table-row">
              <span className="method-name">Inverse Vol</span>
              <span className="vol-value">
                {formatPercent(inverseVolatility.portfolioVolatility)}
              </span>
              {inverseVolatility.weights.map((w, i) => (
                <span key={i} className="weight">
                  {formatPercent(w)}
                </span>
              ))}
            </div>
          )}

          {equalRiskContribution && (
            <div className="table-row highlighted">
              <span className="method-name">ERC</span>
              <span className="vol-value">
                {formatPercent(equalRiskContribution.portfolioVolatility)}
              </span>
              {equalRiskContribution.weights.map((w, i) => (
                <span key={i} className="weight">
                  {formatPercent(w)}
                </span>
              ))}
            </div>
          )}

          {minimumVariance && (
            <div className="table-row">
              <span className="method-name">Min Variance</span>
              <span className="vol-value">
                {formatPercent(minimumVariance.portfolioVolatility)}
              </span>
              {minimumVariance.weights.map((w, i) => (
                <span key={i} className="weight">
                  {formatPercent(w)}
                </span>
              ))}
            </div>
          )}

          {maximumDiversification && (
            <div className="table-row">
              <span className="method-name">Max Diversification</span>
              <span className="vol-value">
                {formatPercent(maximumDiversification.portfolioVolatility)}
              </span>
              {maximumDiversification.weights.map((w, i) => (
                <span key={i} className="weight">
                  {formatPercent(w)}
                </span>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
