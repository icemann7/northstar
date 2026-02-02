import { useState, useMemo, useCallback } from 'react'
import { Target, TrendingUp, Minimize2, Info, AlertCircle } from 'lucide-react'

/**
 * Efficient Frontier Chart Component
 * Visualizes the efficient frontier curve, individual assets, and key portfolios
 */
export default function EfficientFrontierChart({
  frontierData,
  assetNames = [],
  // currentWeights kept for API compatibility
  currentWeights: _currentWeights = null,
  height = 400,
  onPortfolioSelect = null,
}) {
  const [hoveredPoint, setHoveredPoint] = useState(null)
  const [selectedPortfolio, setSelectedPortfolio] = useState(null)
  const [showCML, setShowCML] = useState(true)

  // Extract data (may be empty)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- frontier/assets are derived from frontierData which is already a dep
  const frontier = frontierData?.frontier || []
  // eslint-disable-next-line react-hooks/exhaustive-deps -- assets are derived from frontierData which is already a dep
  const assets = frontierData?.assets || []
  const tangencyPortfolio = frontierData?.tangencyPortfolio
  const minimumVariancePortfolio = frontierData?.minimumVariancePortfolio
  const capitalMarketLine = frontierData?.capitalMarketLine

  // SVG dimensions - defined before hooks that need them
  const svgWidth = 700
  const svgHeight = height
  const paddingLeft = 60
  const paddingTop = 30
  const paddingRight = 40
  const paddingBottom = 50
  const chartWidth = svgWidth - paddingLeft - paddingRight
  const chartHeight = svgHeight - paddingTop - paddingBottom

  // Calculate chart bounds with padding
  const chartBounds = useMemo(() => {
    if (frontier.length === 0 || assets.length === 0) {
      return { minVol: 0, maxVol: 100, minReturn: -10, maxReturn: 50 }
    }

    const allVols = [...frontier.map(p => p.volatility), ...assets.map(a => a.volatility)]
    const allReturns = [...frontier.map(p => p.return), ...assets.map(a => a.return)]

    // Include CML if shown
    if (showCML && capitalMarketLine?.points) {
      allVols.push(...capitalMarketLine.points.map(p => p.volatility))
      allReturns.push(...capitalMarketLine.points.map(p => p.return))
    }

    const minVol = Math.min(...allVols)
    const maxVol = Math.max(...allVols)
    const minReturn = Math.min(...allReturns)
    const maxReturn = Math.max(...allReturns)

    const volPadding = (maxVol - minVol) * 0.15
    const returnPadding = (maxReturn - minReturn) * 0.15

    return {
      minVol: Math.max(0, minVol - volPadding),
      maxVol: maxVol + volPadding,
      minReturn: minReturn - returnPadding,
      maxReturn: maxReturn + returnPadding,
    }
  }, [frontier, assets, capitalMarketLine, showCML])

  // Coordinate transformations
  const toSvgX = useCallback(
    volatility => {
      if (chartBounds.maxVol === chartBounds.minVol) return paddingLeft + chartWidth / 2
      return (
        paddingLeft +
        ((volatility - chartBounds.minVol) / (chartBounds.maxVol - chartBounds.minVol)) * chartWidth
      )
    },
    [chartBounds, chartWidth, paddingLeft]
  )

  const toSvgY = useCallback(
    returnVal => {
      if (chartBounds.maxReturn === chartBounds.minReturn) return paddingTop + chartHeight / 2
      return (
        paddingTop +
        ((chartBounds.maxReturn - returnVal) / (chartBounds.maxReturn - chartBounds.minReturn)) *
          chartHeight
      )
    },
    [chartBounds, chartHeight, paddingTop]
  )

  // Generate frontier curve path
  const frontierPath = useMemo(() => {
    if (frontier.length === 0) return ''
    return frontier
      .map(
        (point, i) => `${i === 0 ? 'M' : 'L'} ${toSvgX(point.volatility)} ${toSvgY(point.return)}`
      )
      .join(' ')
  }, [frontier, toSvgX, toSvgY])

  // Generate CML path
  const cmlPath = useMemo(() => {
    if (!showCML || !capitalMarketLine?.points) return ''
    return capitalMarketLine.points
      .map(
        (point, i) => `${i === 0 ? 'M' : 'L'} ${toSvgX(point.volatility)} ${toSvgY(point.return)}`
      )
      .join(' ')
  }, [showCML, capitalMarketLine, toSvgX, toSvgY])

  // Handle point hover
  const handlePointHover = useCallback((point, type) => {
    setHoveredPoint({ ...point, type })
  }, [])

  // Handle portfolio selection
  const handlePortfolioClick = useCallback(
    (portfolio, type) => {
      setSelectedPortfolio({ ...portfolio, type })
      if (onPortfolioSelect) {
        onPortfolioSelect({ ...portfolio, type })
      }
    },
    [onPortfolioSelect]
  )

  // Generate grid lines
  const gridLines = useMemo(() => {
    const volStep = (chartBounds.maxVol - chartBounds.minVol) / 5
    const returnStep = (chartBounds.maxReturn - chartBounds.minReturn) / 5

    const volLines = []
    const returnLines = []

    for (let i = 0; i <= 5; i++) {
      const vol = chartBounds.minVol + i * volStep
      const ret = chartBounds.minReturn + i * returnStep
      volLines.push({ value: vol, x: toSvgX(vol) })
      returnLines.push({ value: ret, y: toSvgY(ret) })
    }

    return { volLines, returnLines }
  }, [chartBounds, toSvgX, toSvgY])

  // Asset colors
  const assetColors = [
    '#58a6ff',
    '#f0883e',
    '#a371f7',
    '#3fb950',
    '#f778ba',
    '#db6d28',
    '#7ee787',
    '#79c0ff',
  ]

  // Validate data - show empty state if no data
  if (!frontierData || frontier.length === 0) {
    return (
      <div className="efficient-frontier-chart empty">
        <AlertCircle size={24} />
        <p>Insufficient data for efficient frontier calculation</p>
        <p className="hint">Run a multi-asset backtest with at least 2 symbols</p>
      </div>
    )
  }

  // Create padding object for render
  const padding = { top: paddingTop, right: paddingRight, bottom: paddingBottom, left: paddingLeft }

  return (
    <div className="efficient-frontier-chart">
      {/* Header */}
      <div className="frontier-header">
        <div className="frontier-title">
          <Target size={18} />
          <span>Efficient Frontier</span>
        </div>
        <div className="frontier-controls">
          <label className="control-toggle">
            <input type="checkbox" checked={showCML} onChange={e => setShowCML(e.target.checked)} />
            <span>Capital Market Line</span>
          </label>
        </div>
      </div>

      {/* Chart */}
      <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="frontier-svg">
        {/* Gradient definition for frontier curve */}
        <defs>
          <linearGradient id="frontierGradient" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#58a6ff" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#a371f7" stopOpacity="0.8" />
          </linearGradient>
          <linearGradient id="cmlGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3fb950" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#3fb950" stopOpacity="0.2" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        <g className="grid">
          {gridLines.volLines.map((line, i) => (
            <line
              key={`vol-${i}`}
              x1={line.x}
              y1={padding.top}
              x2={line.x}
              y2={svgHeight - padding.bottom}
              stroke="var(--border-subtle)"
              strokeDasharray="2,4"
            />
          ))}
          {gridLines.returnLines.map((line, i) => (
            <line
              key={`ret-${i}`}
              x1={padding.left}
              y1={line.y}
              x2={svgWidth - padding.right}
              y2={line.y}
              stroke="var(--border-subtle)"
              strokeDasharray="2,4"
            />
          ))}
        </g>

        {/* X-axis labels (Volatility) */}
        <g className="x-axis">
          {gridLines.volLines.map((line, i) => (
            <text
              key={i}
              x={line.x}
              y={svgHeight - padding.bottom + 20}
              fill="var(--text-muted)"
              fontSize="11"
              textAnchor="middle"
            >
              {line.value.toFixed(1)}%
            </text>
          ))}
          <text
            x={padding.left + chartWidth / 2}
            y={svgHeight - 10}
            fill="var(--text-secondary)"
            fontSize="12"
            textAnchor="middle"
          >
            Volatility (Annualized)
          </text>
        </g>

        {/* Y-axis labels (Return) */}
        <g className="y-axis">
          {gridLines.returnLines.map((line, i) => (
            <text
              key={i}
              x={padding.left - 10}
              y={line.y}
              fill="var(--text-muted)"
              fontSize="11"
              textAnchor="end"
              dominantBaseline="middle"
            >
              {line.value.toFixed(1)}%
            </text>
          ))}
          <text
            x={15}
            y={padding.top + chartHeight / 2}
            fill="var(--text-secondary)"
            fontSize="12"
            textAnchor="middle"
            transform={`rotate(-90, 15, ${padding.top + chartHeight / 2})`}
          >
            Expected Return (Annualized)
          </text>
        </g>

        {/* Capital Market Line */}
        {showCML && cmlPath && (
          <path
            d={cmlPath}
            fill="none"
            stroke="url(#cmlGradient)"
            strokeWidth="2"
            strokeDasharray="6,4"
            className="cml-line"
          />
        )}

        {/* Risk-free rate point */}
        {showCML && capitalMarketLine && (
          <g className="risk-free-point">
            <circle
              cx={toSvgX(0)}
              cy={toSvgY(capitalMarketLine.riskFreeRate)}
              r="5"
              fill="var(--bg-secondary)"
              stroke="#3fb950"
              strokeWidth="2"
            />
            <text
              x={toSvgX(0) + 8}
              y={toSvgY(capitalMarketLine.riskFreeRate)}
              fill="var(--text-secondary)"
              fontSize="10"
              dominantBaseline="middle"
            >
              Rf: {capitalMarketLine.riskFreeRate}%
            </text>
          </g>
        )}

        {/* Efficient frontier curve */}
        <path
          d={frontierPath}
          fill="none"
          stroke="url(#frontierGradient)"
          strokeWidth="3"
          className="frontier-curve"
        />

        {/* Clickable frontier points */}
        {frontier.map((point, i) => (
          <circle
            key={`frontier-${i}`}
            cx={toSvgX(point.volatility)}
            cy={toSvgY(point.return)}
            r={hoveredPoint?.type === 'frontier' && hoveredPoint?.index === i ? 6 : 4}
            fill="var(--bg-secondary)"
            stroke="#58a6ff"
            strokeWidth="2"
            className="frontier-point"
            onMouseEnter={() => handlePointHover({ ...point, index: i }, 'frontier')}
            onMouseLeave={() => setHoveredPoint(null)}
            onClick={() => handlePortfolioClick(point, 'frontier')}
            style={{ cursor: 'pointer' }}
          />
        ))}

        {/* Individual asset points */}
        {assets.map((asset, i) => (
          <g key={`asset-${i}`} className="asset-point">
            <circle
              cx={toSvgX(asset.volatility)}
              cy={toSvgY(asset.return)}
              r={hoveredPoint?.type === 'asset' && hoveredPoint?.index === i ? 10 : 8}
              fill={assetColors[i % assetColors.length]}
              stroke="var(--bg-primary)"
              strokeWidth="2"
              onMouseEnter={() => handlePointHover({ ...asset, index: i }, 'asset')}
              onMouseLeave={() => setHoveredPoint(null)}
              style={{ cursor: 'pointer' }}
            />
            <text
              x={toSvgX(asset.volatility)}
              y={toSvgY(asset.return) - 14}
              fill="var(--text-secondary)"
              fontSize="10"
              textAnchor="middle"
            >
              {assetNames[i] || `Asset ${i + 1}`}
            </text>
          </g>
        ))}

        {/* Minimum Variance Portfolio */}
        {minimumVariancePortfolio && (
          <g className="special-portfolio min-var">
            <circle
              cx={toSvgX(minimumVariancePortfolio.volatility)}
              cy={toSvgY(minimumVariancePortfolio.return)}
              r={selectedPortfolio?.type === 'minVar' ? 12 : 10}
              fill="var(--bg-secondary)"
              stroke="#f0883e"
              strokeWidth="3"
              onMouseEnter={() => handlePointHover(minimumVariancePortfolio, 'minVar')}
              onMouseLeave={() => setHoveredPoint(null)}
              onClick={() => handlePortfolioClick(minimumVariancePortfolio, 'minVar')}
              style={{ cursor: 'pointer' }}
            />
            <Minimize2
              x={toSvgX(minimumVariancePortfolio.volatility) - 6}
              y={toSvgY(minimumVariancePortfolio.return) - 6}
              size={12}
              color="#f0883e"
              style={{ pointerEvents: 'none' }}
            />
          </g>
        )}

        {/* Tangency Portfolio (Max Sharpe) */}
        {tangencyPortfolio && (
          <g className="special-portfolio tangency">
            <circle
              cx={toSvgX(tangencyPortfolio.volatility)}
              cy={toSvgY(tangencyPortfolio.return)}
              r={selectedPortfolio?.type === 'tangency' ? 12 : 10}
              fill="var(--bg-secondary)"
              stroke="#3fb950"
              strokeWidth="3"
              onMouseEnter={() => handlePointHover(tangencyPortfolio, 'tangency')}
              onMouseLeave={() => setHoveredPoint(null)}
              onClick={() => handlePortfolioClick(tangencyPortfolio, 'tangency')}
              style={{ cursor: 'pointer' }}
            />
            <TrendingUp
              x={toSvgX(tangencyPortfolio.volatility) - 6}
              y={toSvgY(tangencyPortfolio.return) - 6}
              size={12}
              color="#3fb950"
              style={{ pointerEvents: 'none' }}
            />
          </g>
        )}

        {/* Hover tooltip */}
        {hoveredPoint && (
          <g className="tooltip-group">
            <rect
              x={toSvgX(hoveredPoint.volatility) + 15}
              y={toSvgY(hoveredPoint.return) - 45}
              width="140"
              height="80"
              fill="var(--bg-secondary)"
              stroke="var(--border-color)"
              rx="6"
            />
            <text
              x={toSvgX(hoveredPoint.volatility) + 25}
              y={toSvgY(hoveredPoint.return) - 25}
              fill="var(--text-primary)"
              fontSize="12"
              fontWeight="600"
            >
              {hoveredPoint.type === 'asset'
                ? assetNames[hoveredPoint.index] || `Asset ${hoveredPoint.index + 1}`
                : hoveredPoint.type === 'tangency'
                  ? 'Tangency Portfolio'
                  : hoveredPoint.type === 'minVar'
                    ? 'Min Variance'
                    : `Portfolio ${hoveredPoint.index + 1}`}
            </text>
            <text
              x={toSvgX(hoveredPoint.volatility) + 25}
              y={toSvgY(hoveredPoint.return) - 5}
              fill="var(--text-secondary)"
              fontSize="11"
            >
              Return: {hoveredPoint.return?.toFixed(2) || '—'}%
            </text>
            <text
              x={toSvgX(hoveredPoint.volatility) + 25}
              y={toSvgY(hoveredPoint.return) + 12}
              fill="var(--text-secondary)"
              fontSize="11"
            >
              Volatility: {hoveredPoint.volatility?.toFixed(2) || '—'}%
            </text>
            <text
              x={toSvgX(hoveredPoint.volatility) + 25}
              y={toSvgY(hoveredPoint.return) + 29}
              fill="var(--text-secondary)"
              fontSize="11"
            >
              Sharpe:{' '}
              {hoveredPoint.sharpe?.toFixed(2) || hoveredPoint.sharpeRatio?.toFixed(2) || '—'}
            </text>
          </g>
        )}
      </svg>

      {/* Legend */}
      <div className="frontier-legend">
        <div className="legend-item">
          <span className="legend-line gradient"></span>
          <span>Efficient Frontier</span>
        </div>
        {showCML && (
          <div className="legend-item">
            <span className="legend-line cml"></span>
            <span>Capital Market Line</span>
          </div>
        )}
        <div className="legend-item">
          <span className="legend-dot tangency"></span>
          <span>Tangency (Max Sharpe)</span>
        </div>
        <div className="legend-item">
          <span className="legend-dot minvar"></span>
          <span>Minimum Variance</span>
        </div>
        {assets.slice(0, 4).map((_, i) => (
          <div key={i} className="legend-item">
            <span className="legend-dot" style={{ background: assetColors[i] }}></span>
            <span>{assetNames[i] || `Asset ${i + 1}`}</span>
          </div>
        ))}
        {assets.length > 4 && (
          <div className="legend-item">
            <span className="legend-dot" style={{ background: 'var(--text-muted)' }}></span>
            <span>+{assets.length - 4} more</span>
          </div>
        )}
      </div>

      {/* Selected portfolio details */}
      {selectedPortfolio && selectedPortfolio.weights && (
        <div className="selected-portfolio-panel">
          <div className="panel-header">
            <h4>
              {selectedPortfolio.type === 'tangency'
                ? 'Tangency Portfolio'
                : selectedPortfolio.type === 'minVar'
                  ? 'Minimum Variance Portfolio'
                  : 'Selected Portfolio'}
            </h4>
            <button className="close-btn" onClick={() => setSelectedPortfolio(null)}>
              ×
            </button>
          </div>
          <div className="panel-metrics">
            <div className="metric">
              <span className="label">Expected Return</span>
              <span className="value positive">{selectedPortfolio.return?.toFixed(2)}%</span>
            </div>
            <div className="metric">
              <span className="label">Volatility</span>
              <span className="value">{selectedPortfolio.volatility?.toFixed(2)}%</span>
            </div>
            <div className="metric">
              <span className="label">Sharpe Ratio</span>
              <span className="value">
                {(selectedPortfolio.sharpe || selectedPortfolio.sharpeRatio)?.toFixed(2)}
              </span>
            </div>
          </div>
          <div className="panel-weights">
            <h5>Allocation</h5>
            <div className="weight-bars">
              {selectedPortfolio.weights.map((weight, i) => (
                <div key={i} className="weight-bar-row">
                  <span className="asset-name">{assetNames[i] || `Asset ${i + 1}`}</span>
                  <div className="bar-container">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${Math.min(weight, 100)}%`,
                        background: assetColors[i % assetColors.length],
                      }}
                    />
                  </div>
                  <span className="weight-value">{weight.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Info box */}
      <div className="frontier-info">
        <Info size={14} />
        <span>
          Click on any point to view allocation details. The tangency portfolio maximizes the Sharpe
          ratio.
        </span>
      </div>
    </div>
  )
}
