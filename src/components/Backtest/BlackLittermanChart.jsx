import { useState, useMemo } from 'react'
import { Info, TrendingUp, Shield, BarChart2, ChevronDown, ChevronUp } from 'lucide-react'

/**
 * Black-Litterman Results Visualization Component
 *
 * Displays the results of Black-Litterman portfolio optimization:
 * - Equilibrium vs Posterior returns comparison
 * - Optimal portfolio weights
 * - Views impact analysis
 * - Asset allocation pie chart
 */
export default function BlackLittermanChart({ blackLittermanData, assetNames = [], height = 400 }) {
  const [showDetails, setShowDetails] = useState(false)
  const [selectedView, setSelectedView] = useState('allocation')

  if (!blackLittermanData || blackLittermanData.error) {
    return (
      <div className="bl-chart-empty">
        <Info size={24} />
        <p>{blackLittermanData?.error || 'No Black-Litterman analysis available'}</p>
        <span className="hint">
          Add investor views in the configuration panel to see how they affect optimal portfolio
          weights.
        </span>
      </div>
    )
  }

  const {
    equilibriumReturns,
    posteriorReturns,
    priorWeights,
    optimalWeights,
    constrainedWeights,
    viewsImpact,
    portfolioStats,
    modelParams,
  } = blackLittermanData

  // Use constrained weights if available, otherwise optimal
  const displayWeights = constrainedWeights || optimalWeights || []
  const hasViews = posteriorReturns && posteriorReturns.length > 0

  // Calculate chart dimensions
  const chartWidth = 580
  const chartHeight = height - 80
  const barWidth = Math.min(60, (chartWidth - 100) / assetNames.length - 10)
  const maxReturn = Math.max(
    ...equilibriumReturns.map(Math.abs),
    ...(posteriorReturns || []).map(Math.abs),
    15
  )

  // Color palette for assets
  const ASSET_COLORS = [
    '#00d4ff', // cyan
    '#00f5d4', // teal
    '#9b5de5', // purple
    '#f15bb5', // pink
    '#fee440', // yellow
    '#00bbf9', // blue
    '#00ff87', // green
    '#ff6b6b', // coral
    '#ffa600', // orange
    '#bc5090', // magenta
  ]

  const getAssetColor = index => ASSET_COLORS[index % ASSET_COLORS.length]

  return (
    <div className="bl-chart" style={{ minHeight: height }}>
      {/* View Selector */}
      <div className="bl-chart-tabs">
        <button
          className={`bl-tab ${selectedView === 'allocation' ? 'active' : ''}`}
          onClick={() => setSelectedView('allocation')}
        >
          <BarChart2 size={14} />
          Allocation
        </button>
        <button
          className={`bl-tab ${selectedView === 'returns' ? 'active' : ''}`}
          onClick={() => setSelectedView('returns')}
        >
          <TrendingUp size={14} />
          Returns
        </button>
        <button
          className={`bl-tab ${selectedView === 'impact' ? 'active' : ''}`}
          onClick={() => setSelectedView('impact')}
          disabled={!hasViews}
        >
          <Shield size={14} />
          Views Impact
        </button>
      </div>

      {/* Allocation View - Pie Chart & Weights */}
      {selectedView === 'allocation' && (
        <div className="bl-allocation-view">
          <div className="bl-allocation-row">
            {/* Pie Chart */}
            <div className="bl-pie-container">
              <svg viewBox="0 0 200 200" className="bl-pie-chart">
                <PieChart
                  weights={displayWeights}
                  colors={assetNames.map((_, i) => getAssetColor(i))}
                  cx={100}
                  cy={100}
                  radius={80}
                />
                <text x="100" y="95" textAnchor="middle" className="pie-center-label">
                  Optimal
                </text>
                <text x="100" y="115" textAnchor="middle" className="pie-center-value">
                  Weights
                </text>
              </svg>
            </div>

            {/* Weights Table */}
            <div className="bl-weights-table">
              <div className="weights-header">
                <span>Asset</span>
                <span>Prior</span>
                <span>Optimal</span>
                <span>Change</span>
              </div>
              {assetNames.map((name, i) => {
                const prior = (priorWeights?.[i] || 0) * 100
                const optimal = (displayWeights[i] || 0) * 100
                const change = optimal - prior

                return (
                  <div key={name} className="weights-row">
                    <span className="asset-name">
                      <span className="asset-dot" style={{ backgroundColor: getAssetColor(i) }} />
                      {name}
                    </span>
                    <span className="prior-weight">{prior.toFixed(1)}%</span>
                    <span className="optimal-weight">{optimal.toFixed(1)}%</span>
                    <span className={`weight-change ${change >= 0 ? 'positive' : 'negative'}`}>
                      {change >= 0 ? '+' : ''}
                      {change.toFixed(1)}%
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Portfolio Stats */}
          {portfolioStats && (
            <div className="bl-portfolio-stats">
              <div className="stat-card">
                <span className="stat-label">Expected Return</span>
                <span className="stat-value positive">
                  {(portfolioStats.expectedReturn * 100).toFixed(2)}%
                </span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Volatility</span>
                <span className="stat-value">{(portfolioStats.volatility * 100).toFixed(2)}%</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Sharpe Ratio</span>
                <span className="stat-value">{portfolioStats.sharpeRatio.toFixed(2)}</span>
              </div>
              {portfolioStats.diversificationRatio && (
                <div className="stat-card">
                  <span className="stat-label">Diversification</span>
                  <span className="stat-value">
                    {portfolioStats.diversificationRatio.toFixed(2)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Returns Comparison View - Bar Chart */}
      {selectedView === 'returns' && (
        <div className="bl-returns-view">
          <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="bl-returns-chart">
            {/* Grid lines */}
            <g className="grid-lines">
              {[-10, -5, 0, 5, 10, 15].map(val => {
                const y = chartHeight / 2 - (val / maxReturn) * (chartHeight / 2 - 30)
                return (
                  <g key={val}>
                    <line
                      x1="60"
                      y1={y}
                      x2={chartWidth - 20}
                      y2={y}
                      stroke="var(--border-subtle)"
                      strokeDasharray="2,4"
                    />
                    <text
                      x="55"
                      y={y + 4}
                      textAnchor="end"
                      className="axis-label"
                      fill="var(--text-muted)"
                      fontSize="10"
                    >
                      {val}%
                    </text>
                  </g>
                )
              })}
            </g>

            {/* Zero line */}
            <line
              x1="60"
              y1={chartHeight / 2}
              x2={chartWidth - 20}
              y2={chartHeight / 2}
              stroke="var(--text-muted)"
              strokeWidth="1"
            />

            {/* Bars */}
            {assetNames.map((name, i) => {
              const x = 80 + i * (barWidth * 2 + 20)
              const equilibrium = equilibriumReturns[i] || 0
              const posterior = posteriorReturns?.[i] || equilibrium
              const centerY = chartHeight / 2

              const eqHeight = Math.abs(equilibrium / maxReturn) * (chartHeight / 2 - 30)
              const eqY = equilibrium >= 0 ? centerY - eqHeight : centerY

              const postHeight = Math.abs(posterior / maxReturn) * (chartHeight / 2 - 30)
              const postY = posterior >= 0 ? centerY - postHeight : centerY

              return (
                <g key={name}>
                  {/* Equilibrium bar */}
                  <rect
                    x={x}
                    y={eqY}
                    width={barWidth}
                    height={eqHeight}
                    fill="var(--text-muted)"
                    opacity="0.5"
                    rx="2"
                  />
                  <text
                    x={x + barWidth / 2}
                    y={equilibrium >= 0 ? eqY - 5 : eqY + eqHeight + 12}
                    textAnchor="middle"
                    className="bar-label"
                    fill="var(--text-secondary)"
                    fontSize="9"
                  >
                    {equilibrium.toFixed(1)}%
                  </text>

                  {/* Posterior bar (if views exist) */}
                  {hasViews && (
                    <>
                      <rect
                        x={x + barWidth + 4}
                        y={postY}
                        width={barWidth}
                        height={postHeight}
                        fill={getAssetColor(i)}
                        opacity="0.8"
                        rx="2"
                      />
                      <text
                        x={x + barWidth + 4 + barWidth / 2}
                        y={posterior >= 0 ? postY - 5 : postY + postHeight + 12}
                        textAnchor="middle"
                        className="bar-label"
                        fill={getAssetColor(i)}
                        fontSize="9"
                      >
                        {posterior.toFixed(1)}%
                      </text>
                    </>
                  )}

                  {/* Asset label */}
                  <text
                    x={x + barWidth + (hasViews ? 2 : 0)}
                    y={chartHeight - 5}
                    textAnchor="middle"
                    className="asset-label"
                    fill="var(--text-secondary)"
                    fontSize="10"
                  >
                    {name.length > 6 ? name.slice(0, 6) : name}
                  </text>
                </g>
              )
            })}

            {/* Legend */}
            <g className="legend" transform={`translate(${chartWidth - 150}, 15)`}>
              <rect
                x="0"
                y="0"
                width="12"
                height="12"
                fill="var(--text-muted)"
                opacity="0.5"
                rx="2"
              />
              <text x="16" y="10" fill="var(--text-secondary)" fontSize="10">
                Equilibrium
              </text>
              {hasViews && (
                <>
                  <rect
                    x="0"
                    y="18"
                    width="12"
                    height="12"
                    fill="var(--accent-primary)"
                    opacity="0.8"
                    rx="2"
                  />
                  <text x="16" y="28" fill="var(--text-secondary)" fontSize="10">
                    Posterior
                  </text>
                </>
              )}
            </g>
          </svg>

          <div className="returns-info">
            <Info size={14} />
            <span>
              {hasViews
                ? 'Posterior returns blend market equilibrium with your views'
                : 'Add views to see how they affect expected returns'}
            </span>
          </div>
        </div>
      )}

      {/* Views Impact View */}
      {selectedView === 'impact' && hasViews && viewsImpact && (
        <div className="bl-impact-view">
          <div className="impact-summary">
            <h4>How Views Changed the Portfolio</h4>
            <div className="impact-grid">
              {viewsImpact.map((impact, i) => (
                <div key={i} className="impact-card">
                  <div className="impact-header">
                    <span className="view-type">{impact.viewType}</span>
                    <span
                      className={`impact-direction ${impact.weightChange >= 0 ? 'positive' : 'negative'}`}
                    >
                      {impact.weightChange >= 0 ? '↑' : '↓'}{' '}
                      {Math.abs(impact.weightChange * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="impact-detail">
                    {impact.viewType === 'absolute' ? (
                      <span>
                        <strong>{impact.asset}</strong> expected to return{' '}
                        <span className={impact.expectedReturn >= 0 ? 'positive' : 'negative'}>
                          {impact.expectedReturn >= 0 ? '+' : ''}
                          {impact.expectedReturn}%
                        </span>
                      </span>
                    ) : (
                      <span>
                        <strong>{impact.longAsset}</strong> to outperform{' '}
                        <strong>{impact.shortAsset}</strong> by{' '}
                        <span className="positive">{Math.abs(impact.expectedReturn)}%</span>
                      </span>
                    )}
                  </div>
                  <div className="impact-confidence">
                    <span>Confidence: {impact.confidence}%</span>
                    <div className="confidence-bar">
                      <div className="confidence-fill" style={{ width: `${impact.confidence}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Weight changes visualization */}
          <div className="weight-changes-chart">
            <h4>Weight Adjustments</h4>
            <div className="changes-bars">
              {assetNames.map((name, i) => {
                const prior = (priorWeights?.[i] || 0) * 100
                const optimal = (displayWeights[i] || 0) * 100
                const change = optimal - prior
                const maxChange = Math.max(
                  ...assetNames.map((_, j) =>
                    Math.abs((displayWeights[j] || 0) * 100 - (priorWeights?.[j] || 0) * 100)
                  ),
                  10
                )

                return (
                  <div key={name} className="change-row">
                    <span className="change-asset">{name}</span>
                    <div className="change-bar-container">
                      <div
                        className={`change-bar ${change >= 0 ? 'positive' : 'negative'}`}
                        style={{
                          width: `${(Math.abs(change) / maxChange) * 100}%`,
                          marginLeft: change < 0 ? 'auto' : '50%',
                          marginRight: change >= 0 ? 'auto' : '50%',
                        }}
                      />
                    </div>
                    <span className={`change-value ${change >= 0 ? 'positive' : 'negative'}`}>
                      {change >= 0 ? '+' : ''}
                      {change.toFixed(1)}%
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Model Details Toggle */}
      <button className="bl-details-toggle" onClick={() => setShowDetails(!showDetails)}>
        <span>Model Parameters</span>
        {showDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {showDetails && modelParams && (
        <div className="bl-model-details">
          <div className="detail-row">
            <span className="detail-label">Risk Aversion (δ)</span>
            <span className="detail-value">{modelParams.delta}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Tau (τ)</span>
            <span className="detail-value">{modelParams.tau}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Risk-Free Rate</span>
            <span className="detail-value">{(modelParams.riskFreeRate * 100).toFixed(2)}%</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Number of Views</span>
            <span className="detail-value">{modelParams.viewCount || 0}</span>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * SVG Pie Chart Component
 */
function PieChart({ weights, colors, cx, cy, radius }) {
  const paths = useMemo(() => {
    const result = []
    let currentAngle = -90 // Start from top

    weights.forEach((weight, i) => {
      if (weight <= 0) return

      const angle = weight * 360
      const startAngle = currentAngle
      const endAngle = currentAngle + angle

      const x1 = cx + radius * Math.cos((startAngle * Math.PI) / 180)
      const y1 = cy + radius * Math.sin((startAngle * Math.PI) / 180)
      const x2 = cx + radius * Math.cos((endAngle * Math.PI) / 180)
      const y2 = cy + radius * Math.sin((endAngle * Math.PI) / 180)

      const largeArc = angle > 180 ? 1 : 0

      const path = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`

      result.push({
        path,
        color: colors[i],
        weight,
      })

      currentAngle += angle
    })

    return result
  }, [weights, colors, cx, cy, radius])

  return (
    <g className="pie-slices">
      {paths.map((slice, i) => (
        <path
          key={i}
          d={slice.path}
          fill={slice.color}
          stroke="var(--bg-primary)"
          strokeWidth="2"
          opacity="0.85"
        >
          <title>{(slice.weight * 100).toFixed(1)}%</title>
        </path>
      ))}
      {/* Center hole for donut effect */}
      <circle cx={cx} cy={cy} r={radius * 0.5} fill="var(--bg-primary)" />
    </g>
  )
}
