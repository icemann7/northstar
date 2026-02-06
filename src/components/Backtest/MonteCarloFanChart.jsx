import { useState, useMemo, useCallback, useRef } from 'react'
import { AlertTriangle, TrendingUp, TrendingDown, Info } from 'lucide-react'

/**
 * Resolve a CSS variable to its computed value
 * @param {string} cssVar - CSS variable like 'var(--text-secondary)' or '--text-secondary'
 * @param {string} fallback - Fallback value if variable is not found
 * @returns {string} The resolved color value
 */
function resolveCssVar(cssVar, fallback = '#888888') {
  if (typeof window === 'undefined' || !document?.documentElement) {
    return fallback
  }
  const style = getComputedStyle(document.documentElement)
  const varName = cssVar.replace(/^var\(/, '').replace(/\)$/, '')
  const value = style.getPropertyValue(varName).trim()
  return value || fallback
}

/**
 * Monte Carlo Fan Chart Component
 * Displays percentile bands from Monte Carlo simulations with risk metrics
 */
export default function MonteCarloFanChart({
  monteCarloResults,
  originalEquityCurve,
  initialCapital = 10000,
  height = 300,
}) {
  const [hoveredIndex, setHoveredIndex] = useState(null)
  const svgRef = useRef(null)

  // Resolve CSS variables to actual color values for SVG rendering
  const chartColors = useMemo(
    () => ({
      borderSubtle: resolveCssVar('--border-subtle', '#374151'),
      accentPrimary: resolveCssVar('--accent-primary', '#58a6ff'),
      accentGreen: resolveCssVar('--accent-green', '#3fb950'),
      accentRed: resolveCssVar('--accent-red', '#f85149'),
      accentOrange: resolveCssVar('--accent-orange', '#d29922'),
      accentYellow: resolveCssVar('--accent-yellow', '#d29922'),
      textMuted: resolveCssVar('--text-muted', '#6e7681'),
      bgPrimary: resolveCssVar('--bg-primary', '#0d1117'),
    }),
    []
  )

  // Calculate percentile bands at each time point
  const percentileBands = useMemo(() => {
    if (!monteCarloResults?.simulations || monteCarloResults.simulations.length === 0) {
      return null
    }

    const simulations = monteCarloResults.simulations
    const numPoints = simulations[0]?.equityCurve?.length || 0

    if (numPoints === 0) return null

    const bands = {
      p5: [],
      p25: [],
      p50: [],
      p75: [],
      p95: [],
      min: [],
      max: [],
    }

    // For each time point, calculate percentiles across all simulations
    for (let i = 0; i < numPoints; i++) {
      const valuesAtPoint = simulations
        .map(sim => sim.equityCurve?.[i])
        .filter(v => v !== undefined)
        .sort((a, b) => a - b)

      const n = valuesAtPoint.length
      if (n === 0) continue

      bands.p5.push(valuesAtPoint[Math.floor(n * 0.05)] || valuesAtPoint[0])
      bands.p25.push(valuesAtPoint[Math.floor(n * 0.25)] || valuesAtPoint[0])
      bands.p50.push(valuesAtPoint[Math.floor(n * 0.5)] || valuesAtPoint[0])
      bands.p75.push(valuesAtPoint[Math.floor(n * 0.75)] || valuesAtPoint[n - 1])
      bands.p95.push(valuesAtPoint[Math.floor(n * 0.95)] || valuesAtPoint[n - 1])
      bands.min.push(valuesAtPoint[0])
      bands.max.push(valuesAtPoint[n - 1])
    }

    return bands
  }, [monteCarloResults])

  // Downsample original equity curve to match simulation points
  const downsampledOriginal = useMemo(() => {
    if (!originalEquityCurve || originalEquityCurve.length === 0) return []
    if (!percentileBands) return []

    const targetLength = percentileBands.p50.length
    if (originalEquityCurve.length <= targetLength) return originalEquityCurve

    const result = []
    const step = originalEquityCurve.length / targetLength

    for (let i = 0; i < targetLength; i++) {
      const index = Math.min(Math.floor(i * step), originalEquityCurve.length - 1)
      result.push(originalEquityCurve[index])
    }

    result[result.length - 1] = originalEquityCurve[originalEquityCurve.length - 1]
    return result
  }, [originalEquityCurve, percentileBands])

  // Calculate chart bounds
  const chartBounds = useMemo(() => {
    if (!percentileBands) {
      return { minY: 0, maxY: initialCapital * 2, minX: 0, maxX: 100 }
    }

    const allValues = [
      ...percentileBands.min,
      ...percentileBands.max,
      ...(downsampledOriginal || []),
    ]

    const minY = Math.min(...allValues) * 0.95
    const maxY = Math.max(...allValues) * 1.05

    return {
      minY,
      maxY,
      minX: 0,
      maxX: percentileBands.p50.length - 1,
    }
  }, [percentileBands, downsampledOriginal, initialCapital])

  // Convert data coordinates to SVG coordinates
  const toSvgX = useCallback(
    index => {
      const width = 560
      const padding = 40
      if (chartBounds.maxX === chartBounds.minX) return padding
      return (
        padding +
        ((index - chartBounds.minX) / (chartBounds.maxX - chartBounds.minX)) *
          (width - padding - 20)
      )
    },
    [chartBounds]
  )

  const toSvgY = useCallback(
    value => {
      const svgHeight = height - 40
      const padding = 20
      if (chartBounds.maxY === chartBounds.minY) return svgHeight / 2
      return (
        padding +
        ((chartBounds.maxY - value) / (chartBounds.maxY - chartBounds.minY)) *
          (svgHeight - 2 * padding)
      )
    },
    [chartBounds, height]
  )

  // Generate path for a data series
  const generatePath = useCallback(
    data => {
      if (!data || data.length === 0) return ''
      return data
        .map((value, i) => `${i === 0 ? 'M' : 'L'} ${toSvgX(i)} ${toSvgY(value)}`)
        .join(' ')
    },
    [toSvgX, toSvgY]
  )

  // Generate area path between two series
  const generateAreaPath = useCallback(
    (upper, lower) => {
      if (!upper || !lower || upper.length === 0) return ''

      let path = `M ${toSvgX(0)} ${toSvgY(upper[0])}`

      // Top edge
      for (let i = 1; i < upper.length; i++) {
        path += ` L ${toSvgX(i)} ${toSvgY(upper[i])}`
      }

      // Bottom edge (reverse)
      for (let i = lower.length - 1; i >= 0; i--) {
        path += ` L ${toSvgX(i)} ${toSvgY(lower[i])}`
      }

      path += ' Z'
      return path
    },
    [toSvgX, toSvgY]
  )

  // Mouse handlers
  const handleMouseMove = e => {
    if (!svgRef.current || !percentileBands) return
    const rect = svgRef.current.getBoundingClientRect()
    const mouseX = e.clientX - rect.left
    const normalizedX = (mouseX - 40) / (rect.width - 60)
    const dataIndex = Math.max(
      0,
      Math.min(Math.floor(normalizedX * percentileBands.p50.length), percentileBands.p50.length - 1)
    )
    setHoveredIndex(dataIndex)
  }

  const handleMouseLeave = () => {
    setHoveredIndex(null)
  }

  // Calculate tooltip data
  const tooltipData = useMemo(() => {
    if (hoveredIndex === null || !percentileBands) return null

    return {
      x: toSvgX(hoveredIndex),
      p5: percentileBands.p5[hoveredIndex],
      p25: percentileBands.p25[hoveredIndex],
      p50: percentileBands.p50[hoveredIndex],
      p75: percentileBands.p75[hoveredIndex],
      p95: percentileBands.p95[hoveredIndex],
      original: downsampledOriginal[hoveredIndex],
    }
  }, [hoveredIndex, percentileBands, downsampledOriginal, toSvgX])

  // Risk of Ruin gauge
  const riskOfRuin = monteCarloResults?.riskOfRuin || 0
  const riskLevel =
    riskOfRuin > 20 ? 'high' : riskOfRuin > 10 ? 'moderate' : riskOfRuin > 5 ? 'low' : 'minimal'
  const riskColor =
    riskOfRuin > 20
      ? chartColors.accentRed
      : riskOfRuin > 10
        ? chartColors.accentOrange
        : riskOfRuin > 5
          ? chartColors.accentYellow
          : chartColors.accentGreen

  if (!monteCarloResults || !percentileBands) {
    return (
      <div className="monte-carlo-fan-chart empty">
        <Info size={24} />
        <p>No Monte Carlo simulation data available</p>
      </div>
    )
  }

  const stats = monteCarloResults.statistics?.totalReturn
  const medianReturn = stats?.median || 0
  const isPositive = medianReturn >= 0

  return (
    <div className="monte-carlo-fan-chart">
      {/* Chart Header */}
      <div className="fan-chart-header">
        <div className="chart-title">
          <span>Monte Carlo Projection</span>
          <span className={`median-return ${isPositive ? 'positive' : 'negative'}`}>
            {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            Median: {isPositive ? '+' : ''}
            {medianReturn.toFixed(2)}%
          </span>
        </div>
        <div className="simulation-count">
          {monteCarloResults.simulations?.length || 0} simulations
        </div>
      </div>

      {/* Risk of Ruin Gauge */}
      <div className="risk-of-ruin-gauge">
        <div className="gauge-header">
          <AlertTriangle size={14} style={{ color: riskColor }} />
          <span>Risk of Ruin</span>
          <span className="risk-value" style={{ color: riskColor }}>
            {riskOfRuin.toFixed(1)}%
          </span>
        </div>
        <div className="gauge-bar">
          <div
            className="gauge-fill"
            style={{
              width: `${Math.min(riskOfRuin, 100)}%`,
              background: riskColor,
            }}
          />
          <div className="gauge-markers">
            <span className="marker" style={{ left: '5%' }}>
              5%
            </span>
            <span className="marker" style={{ left: '10%' }}>
              10%
            </span>
            <span className="marker" style={{ left: '20%' }}>
              20%
            </span>
          </div>
        </div>
        <div className="risk-label" style={{ color: riskColor }}>
          {riskLevel.charAt(0).toUpperCase() + riskLevel.slice(1)} Risk
        </div>
      </div>

      {/* SVG Fan Chart */}
      <svg
        ref={svgRef}
        viewBox={`0 0 600 ${height}`}
        className="fan-chart-svg"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* Grid lines */}
        <g className="grid-lines">
          {[0, 0.25, 0.5, 0.75, 1].map(pct => (
            <line
              key={pct}
              x1="40"
              y1={20 + pct * (height - 60)}
              x2="580"
              y2={20 + pct * (height - 60)}
              stroke={chartColors.borderSubtle}
              strokeDasharray="2,4"
            />
          ))}
        </g>

        {/* 5th-95th percentile band (lightest) */}
        <path
          d={generateAreaPath(percentileBands.p95, percentileBands.p5)}
          fill="rgba(102, 126, 234, 0.1)"
          className="percentile-band p5-p95"
        />

        {/* 25th-75th percentile band (medium) */}
        <path
          d={generateAreaPath(percentileBands.p75, percentileBands.p25)}
          fill="rgba(102, 126, 234, 0.2)"
          className="percentile-band p25-p75"
        />

        {/* Median line */}
        <path
          d={generatePath(percentileBands.p50)}
          fill="none"
          stroke={chartColors.accentPrimary}
          strokeWidth="2"
          className="median-line"
        />

        {/* Original equity curve */}
        {downsampledOriginal.length > 0 && (
          <path
            d={generatePath(downsampledOriginal)}
            fill="none"
            stroke={isPositive ? chartColors.accentGreen : chartColors.accentRed}
            strokeWidth="2.5"
            strokeDasharray="none"
            className="original-line"
          />
        )}

        {/* Hover crosshair */}
        {tooltipData && (
          <>
            <line
              x1={tooltipData.x}
              y1="20"
              x2={tooltipData.x}
              y2={height - 20}
              stroke={chartColors.textMuted}
              strokeDasharray="2,2"
              strokeOpacity="0.5"
            />
            {/* Points at each percentile */}
            <circle
              cx={tooltipData.x}
              cy={toSvgY(tooltipData.p95)}
              r="3"
              fill="rgba(102, 126, 234, 0.4)"
            />
            <circle
              cx={tooltipData.x}
              cy={toSvgY(tooltipData.p75)}
              r="3"
              fill="rgba(102, 126, 234, 0.6)"
            />
            <circle
              cx={tooltipData.x}
              cy={toSvgY(tooltipData.p50)}
              r="4"
              fill={chartColors.accentPrimary}
            />
            <circle
              cx={tooltipData.x}
              cy={toSvgY(tooltipData.p25)}
              r="3"
              fill="rgba(102, 126, 234, 0.6)"
            />
            <circle
              cx={tooltipData.x}
              cy={toSvgY(tooltipData.p5)}
              r="3"
              fill="rgba(102, 126, 234, 0.4)"
            />
            {tooltipData.original && (
              <circle
                cx={tooltipData.x}
                cy={toSvgY(tooltipData.original)}
                r="5"
                fill={isPositive ? chartColors.accentGreen : chartColors.accentRed}
                stroke={chartColors.bgPrimary}
                strokeWidth="2"
              />
            )}
          </>
        )}

        {/* Y-axis labels */}
        <g className="y-axis">
          {[chartBounds.maxY, (chartBounds.maxY + chartBounds.minY) / 2, chartBounds.minY].map(
            (val, i) => (
              <text
                key={i}
                x="35"
                y={20 + i * ((height - 60) / 2)}
                fill={chartColors.textMuted}
                fontSize="10"
                textAnchor="end"
                dominantBaseline="middle"
              >
                ${(val / 1000).toFixed(1)}k
              </text>
            )
          )}
        </g>

        {/* X-axis labels */}
        <text x="40" y={height - 5} fill={chartColors.textMuted} fontSize="10">
          Start
        </text>
        <text x="560" y={height - 5} fill={chartColors.textMuted} fontSize="10" textAnchor="end">
          End
        </text>
      </svg>

      {/* Tooltip */}
      {tooltipData && (
        <div
          className="fan-chart-tooltip"
          style={{ left: `${Math.min(tooltipData.x, 450)}px`, top: '60px' }}
        >
          <div className="tooltip-row">
            <span className="label">95th %ile</span>
            <span className="value">
              ${tooltipData.p95?.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </div>
          <div className="tooltip-row">
            <span className="label">75th %ile</span>
            <span className="value">
              ${tooltipData.p75?.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </div>
          <div className="tooltip-row highlight">
            <span className="label">Median</span>
            <span className="value">
              ${tooltipData.p50?.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </div>
          <div className="tooltip-row">
            <span className="label">25th %ile</span>
            <span className="value">
              ${tooltipData.p25?.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </div>
          <div className="tooltip-row">
            <span className="label">5th %ile</span>
            <span className="value">
              ${tooltipData.p5?.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </div>
          {tooltipData.original && (
            <div className="tooltip-row original">
              <span className="label">Actual</span>
              <span
                className="value"
                style={{ color: isPositive ? 'var(--accent-green)' : 'var(--accent-red)' }}
              >
                ${tooltipData.original?.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="fan-chart-legend">
        <span className="legend-item">
          <span className="legend-color" style={{ background: 'rgba(102, 126, 234, 0.15)' }}></span>
          5th-95th %ile
        </span>
        <span className="legend-item">
          <span className="legend-color" style={{ background: 'rgba(102, 126, 234, 0.3)' }}></span>
          25th-75th %ile
        </span>
        <span className="legend-item">
          <span
            className="legend-color"
            style={{ background: 'var(--accent-primary)', width: '16px', height: '2px' }}
          ></span>
          Median
        </span>
        <span className="legend-item">
          <span
            className="legend-color"
            style={{
              background: isPositive ? 'var(--accent-green)' : 'var(--accent-red)',
              width: '16px',
              height: '3px',
            }}
          ></span>
          Actual Result
        </span>
      </div>
    </div>
  )
}
