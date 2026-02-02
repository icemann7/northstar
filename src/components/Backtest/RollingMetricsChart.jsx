import { useMemo, useState, useRef } from 'react'
import { Activity, TrendingUp, TrendingDown, BarChart3, Info } from 'lucide-react'

/**
 * RollingMetricsChart Component
 * Displays rolling performance metrics (Sharpe, returns, volatility, drawdown)
 * across multiple time windows (3M, 6M, 1Y)
 */
export default function RollingMetricsChart({
  rollingData,
  selectedMetric = 'rollingSharpe',
  height = 250,
  onMetricChange,
}) {
  const [hoveredIndex, setHoveredIndex] = useState(null)
  const svgRef = useRef(null)

  // Metric configuration
  const metricConfig = {
    rollingSharpe: {
      label: 'Rolling Sharpe Ratio',
      shortLabel: 'Sharpe',
      format: v => v.toFixed(2),
      color: 'var(--accent-blue)',
      icon: Activity,
      threshold: 0,
      thresholdLabel: '0 (neutral)',
    },
    rollingReturns: {
      label: 'Rolling Annualized Returns',
      shortLabel: 'Returns',
      format: v => `${v.toFixed(1)}%`,
      color: 'var(--accent-green)',
      icon: TrendingUp,
      threshold: 0,
      thresholdLabel: '0% (breakeven)',
    },
    rollingVolatility: {
      label: 'Rolling Volatility',
      shortLabel: 'Volatility',
      format: v => `${v.toFixed(1)}%`,
      color: 'var(--accent-orange)',
      icon: BarChart3,
      threshold: 20,
      thresholdLabel: '20% (avg market)',
    },
    rollingMaxDrawdown: {
      label: 'Rolling Max Drawdown',
      shortLabel: 'Max DD',
      format: v => `-${v.toFixed(1)}%`,
      color: 'var(--accent-red)',
      icon: TrendingDown,
      threshold: 10,
      thresholdLabel: '10% (moderate)',
    },
  }

  const config = metricConfig[selectedMetric] || metricConfig.rollingSharpe
  // Icon available for potential future use
  // const Icon = config.icon

  // Window colors
  const windowColors = {
    '63d': '#22c55e', // Green - 3 months
    '126d': '#3b82f6', // Blue - 6 months
    '252d': '#f59e0b', // Orange - 1 year
  }

  const windowLabels = {
    '63d': '3 Month',
    '126d': '6 Month',
    '252d': '1 Year',
  }

  // Process data for chart
  const chartData = useMemo(() => {
    if (!rollingData || !rollingData['252d'] || rollingData['252d'].dates.length === 0) {
      return null
    }

    // Use 252d (1 year) as the base timeline since it has the most constraints
    const baseDates = rollingData['252d'].dates
    const baseMetric = rollingData['252d'][selectedMetric]

    // Build combined data
    const combined = baseDates.map((date, i) => ({
      date,
      '3M': rollingData['63d']?.[selectedMetric]?.[i] ?? null,
      '6M': rollingData['126d']?.[selectedMetric]?.[i] ?? null,
      '1Y': baseMetric[i] ?? null,
    }))

    // Calculate bounds
    const allValues = [...Object.values(rollingData).flatMap(w => w[selectedMetric] || [])].filter(
      v => v !== null && !isNaN(v)
    )

    if (allValues.length === 0) return null

    const minValue = Math.min(...allValues)
    const maxValue = Math.max(...allValues)
    const padding = (maxValue - minValue) * 0.1 || 1

    return {
      data: combined,
      minY: minValue - padding,
      maxY: maxValue + padding,
      minX: 0,
      maxX: combined.length - 1,
    }
  }, [rollingData, selectedMetric])

  // Summary statistics for the selected metric
  const summaryStats = useMemo(() => {
    if (!rollingData) return null

    const stats = {}
    for (const [windowKey, windowData] of Object.entries(rollingData)) {
      const values = windowData[selectedMetric]?.filter(v => v !== null && !isNaN(v)) || []
      if (values.length === 0) continue

      const sorted = [...values].sort((a, b) => a - b)
      const mean = values.reduce((a, b) => a + b, 0) / values.length
      const median =
        sorted.length % 2 === 0
          ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
          : sorted[Math.floor(sorted.length / 2)]

      stats[windowKey] = {
        current: values[values.length - 1],
        mean,
        median,
        min: sorted[0],
        max: sorted[sorted.length - 1],
        percentPositive: (
          (values.filter(v => v > config.threshold).length / values.length) *
          100
        ).toFixed(0),
      }
    }

    return stats
  }, [rollingData, selectedMetric, config.threshold])

  // SVG coordinate transformations
  const toSvgX = index => {
    if (!chartData) return 50
    const width = 560
    const padding = 50
    if (chartData.maxX === chartData.minX) return padding
    return (
      padding +
      ((index - chartData.minX) / (chartData.maxX - chartData.minX)) * (width - padding - 20)
    )
  }

  const toSvgY = value => {
    if (!chartData) return height / 2
    const svgHeight = height - 40
    const padding = 20
    if (chartData.maxY === chartData.minY) return svgHeight / 2
    return (
      padding +
      ((chartData.maxY - value) / (chartData.maxY - chartData.minY)) * (svgHeight - padding)
    )
  }

  // Generate line path for a window
  const generatePath = windowKey => {
    if (!chartData) return ''

    const fieldMap = { '63d': '3M', '126d': '6M', '252d': '1Y' }
    const field = fieldMap[windowKey]

    let path = ''
    let started = false

    for (let i = 0; i < chartData.data.length; i++) {
      const value = chartData.data[i][field]
      if (value === null || isNaN(value)) continue

      if (!started) {
        path = `M ${toSvgX(i)} ${toSvgY(value)}`
        started = true
      } else {
        path += ` L ${toSvgX(i)} ${toSvgY(value)}`
      }
    }

    return path
  }

  // Mouse handlers
  const handleMouseMove = e => {
    if (!svgRef.current || !chartData) return
    const rect = svgRef.current.getBoundingClientRect()
    const mouseX = e.clientX - rect.left
    const normalizedX = (mouseX - 50) / (rect.width - 70)
    const dataIndex = Math.max(
      0,
      Math.min(Math.floor(normalizedX * chartData.data.length), chartData.data.length - 1)
    )
    setHoveredIndex(dataIndex)
  }

  const handleMouseLeave = () => {
    setHoveredIndex(null)
  }

  if (!chartData || chartData.data.length < 2) {
    return (
      <div className="rolling-metrics-chart empty">
        <Info size={24} />
        <p>Not enough data for rolling metrics analysis</p>
        <p className="subtext">Requires at least 1 year of backtest data</p>
      </div>
    )
  }

  const hoveredData = hoveredIndex !== null ? chartData.data[hoveredIndex] : null

  return (
    <div className="rolling-metrics-chart">
      {/* Metric Selector */}
      <div className="rolling-metrics-header">
        <div className="metric-selector">
          <select
            value={selectedMetric}
            onChange={e => onMetricChange && onMetricChange(e.target.value)}
            className="metric-dropdown"
          >
            <option value="rollingSharpe">Rolling Sharpe Ratio</option>
            <option value="rollingReturns">Rolling Returns (Ann.)</option>
            <option value="rollingVolatility">Rolling Volatility</option>
            <option value="rollingMaxDrawdown">Rolling Max Drawdown</option>
          </select>
        </div>

        {/* Legend */}
        <div className="rolling-legend">
          {Object.entries(windowLabels).map(([key, label]) => (
            <div key={key} className="legend-item">
              <span className="legend-color" style={{ background: windowColors[key] }} />
              <span className="legend-label">{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Summary Stats */}
      {summaryStats && (
        <div className="rolling-stats">
          {Object.entries(summaryStats).map(([windowKey, stats]) => (
            <div
              key={windowKey}
              className="stat-card"
              style={{ borderColor: windowColors[windowKey] }}
            >
              <div className="stat-header">
                <span className="stat-window" style={{ color: windowColors[windowKey] }}>
                  {windowLabels[windowKey]}
                </span>
              </div>
              <div className="stat-current">
                <span className="stat-label">Current</span>
                <span className="stat-value">{config.format(stats.current)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-mini">
                  <span className="label">Avg</span>
                  <span className="value">{config.format(stats.mean)}</span>
                </span>
                <span className="stat-mini">
                  <span className="label">Min</span>
                  <span className="value">{config.format(stats.min)}</span>
                </span>
                <span className="stat-mini">
                  <span className="label">Max</span>
                  <span className="value">{config.format(stats.max)}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SVG Chart */}
      <svg
        ref={svgRef}
        viewBox={`0 0 600 ${height}`}
        className="rolling-svg"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* Grid lines */}
        <g className="grid-lines">
          {Array.from({ length: 5 }).map((_, i) => {
            const value = chartData.minY + (chartData.maxY - chartData.minY) * (i / 4)
            return (
              <g key={i}>
                <line
                  x1="50"
                  y1={toSvgY(value)}
                  x2="580"
                  y2={toSvgY(value)}
                  stroke="var(--border-subtle)"
                  strokeDasharray="2,4"
                  strokeWidth="1"
                />
                <text
                  x="45"
                  y={toSvgY(value)}
                  fill="var(--text-muted)"
                  fontSize="10"
                  textAnchor="end"
                  dominantBaseline="middle"
                >
                  {config.format(value)}
                </text>
              </g>
            )
          })}
        </g>

        {/* Threshold line */}
        {config.threshold !== undefined &&
          chartData.minY <= config.threshold &&
          chartData.maxY >= config.threshold && (
            <g className="threshold-line">
              <line
                x1="50"
                y1={toSvgY(config.threshold)}
                x2="580"
                y2={toSvgY(config.threshold)}
                stroke="var(--text-muted)"
                strokeDasharray="4,4"
                strokeWidth="1.5"
              />
              <text
                x="575"
                y={toSvgY(config.threshold) - 8}
                fill="var(--text-muted)"
                fontSize="9"
                textAnchor="end"
              >
                {config.thresholdLabel}
              </text>
            </g>
          )}

        {/* Lines for each window */}
        {Object.entries(windowColors).map(([windowKey, color]) => (
          <path
            key={windowKey}
            d={generatePath(windowKey)}
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.9"
          />
        ))}

        {/* Hover crosshair */}
        {hoveredData && (
          <>
            <line
              x1={toSvgX(hoveredIndex)}
              y1="20"
              x2={toSvgX(hoveredIndex)}
              y2={height - 20}
              stroke="var(--text-muted)"
              strokeDasharray="2,2"
              strokeOpacity="0.5"
            />
            {/* Hover dots for each window */}
            {Object.entries(windowColors).map(([windowKey, color]) => {
              const fieldMap = { '63d': '3M', '126d': '6M', '252d': '1Y' }
              const value = hoveredData[fieldMap[windowKey]]
              if (value === null || isNaN(value)) return null
              return (
                <circle
                  key={windowKey}
                  cx={toSvgX(hoveredIndex)}
                  cy={toSvgY(value)}
                  r="5"
                  fill={color}
                  stroke="var(--bg-primary)"
                  strokeWidth="2"
                />
              )
            })}
          </>
        )}

        {/* X-axis labels */}
        <text x="50" y={height - 5} fill="var(--text-muted)" fontSize="10">
          {chartData.data[0]?.date}
        </text>
        <text x="560" y={height - 5} fill="var(--text-muted)" fontSize="10" textAnchor="end">
          {chartData.data[chartData.data.length - 1]?.date}
        </text>
      </svg>

      {/* Tooltip */}
      {hoveredData && (
        <div
          className="rolling-tooltip"
          style={{ left: `${Math.min(toSvgX(hoveredIndex), 450)}px`, top: '150px' }}
        >
          <div className="tooltip-date">{hoveredData.date}</div>
          {Object.entries(windowLabels).map(([windowKey, label]) => {
            const fieldMap = { '63d': '3M', '126d': '6M', '252d': '1Y' }
            const value = hoveredData[fieldMap[windowKey]]
            if (value === null || isNaN(value)) return null
            return (
              <div key={windowKey} className="tooltip-row">
                <span className="tooltip-dot" style={{ background: windowColors[windowKey] }} />
                <span className="label">{label}</span>
                <span className="value">{config.format(value)}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
