import { useMemo, useState, useRef } from 'react'
import { TrendingDown, Clock, AlertTriangle, Info } from 'lucide-react'

/**
 * DrawdownChart Component
 * Displays drawdown over time with duration analysis
 */
export default function DrawdownChart({
  equityWithDates,
  // initialCapital kept for API compatibility
  initialCapital: _initialCapital = 10000,
  height = 200,
}) {
  const [hoveredIndex, setHoveredIndex] = useState(null)
  const [ddPage, setDdPage] = useState(0)
  const svgRef = useRef(null)
  const DD_PAGE_SIZE = 10

  // Calculate drawdown series and periods
  const drawdownAnalysis = useMemo(() => {
    if (!equityWithDates || equityWithDates.length < 2) {
      return null
    }

    const drawdowns = []
    const periods = []
    let peak = equityWithDates[0].value
    let currentPeriodStart = null
    let currentPeriodPeakValue = peak
    let maxDrawdown = 0
    let maxDrawdownIdx = 0

    for (let i = 0; i < equityWithDates.length; i++) {
      const value = equityWithDates[i].value

      // Update peak if we hit new high
      if (value > peak) {
        // If we were in a drawdown period, close it
        if (currentPeriodStart !== null) {
          const periodEnd = i - 1
          const recoveryDate = equityWithDates[i].date
          const startDate = equityWithDates[currentPeriodStart].date

          periods.push({
            startIdx: currentPeriodStart,
            endIdx: periodEnd,
            recoveryIdx: i,
            startDate,
            endDate: equityWithDates[periodEnd].date,
            recoveryDate,
            peakValue: currentPeriodPeakValue,
            troughValue: Math.min(
              ...equityWithDates.slice(currentPeriodStart, i).map(e => e.value)
            ),
            duration: periodEnd - currentPeriodStart + 1,
            recoveryDays: i - currentPeriodStart,
          })

          currentPeriodStart = null
        }

        peak = value
        currentPeriodPeakValue = value
      }

      // Calculate current drawdown
      const drawdown = peak > 0 ? ((peak - value) / peak) * 100 : 0
      drawdowns.push({
        date: equityWithDates[i].date,
        value: -drawdown, // Negative for display
        equity: value,
      })

      // Track max drawdown
      if (drawdown > maxDrawdown) {
        maxDrawdown = drawdown
        maxDrawdownIdx = i
      }

      // Start new drawdown period if we're below peak
      if (value < peak && currentPeriodStart === null) {
        currentPeriodStart = i
        currentPeriodPeakValue = peak
      }
    }

    // Handle ongoing drawdown (didn't recover by end)
    if (currentPeriodStart !== null) {
      const lastIdx = equityWithDates.length - 1
      periods.push({
        startIdx: currentPeriodStart,
        endIdx: lastIdx,
        recoveryIdx: null,
        startDate: equityWithDates[currentPeriodStart].date,
        endDate: equityWithDates[lastIdx].date,
        recoveryDate: null,
        peakValue: currentPeriodPeakValue,
        troughValue: Math.min(...equityWithDates.slice(currentPeriodStart).map(e => e.value)),
        duration: lastIdx - currentPeriodStart + 1,
        recoveryDays: null,
        ongoing: true,
      })
    }

    // Calculate stats
    const avgDuration =
      periods.length > 0 ? periods.reduce((sum, p) => sum + p.duration, 0) / periods.length : 0

    const recoveredPeriods = periods.filter(p => p.recoveryIdx !== null)
    const avgRecovery =
      recoveredPeriods.length > 0
        ? recoveredPeriods.reduce((sum, p) => sum + p.recoveryDays, 0) / recoveredPeriods.length
        : 0

    const longestPeriod = periods.reduce(
      (max, p) => (p.duration > (max?.duration || 0) ? p : max),
      null
    )

    return {
      drawdowns,
      periods,
      maxDrawdown,
      maxDrawdownIdx,
      avgDuration: Math.round(avgDuration),
      avgRecovery: Math.round(avgRecovery),
      longestPeriod,
    }
  }, [equityWithDates])

  // Chart bounds
  const chartBounds = useMemo(() => {
    if (!drawdownAnalysis) {
      return { minY: -50, maxY: 0, minX: 0, maxX: 100 }
    }

    const minDrawdown = Math.min(...drawdownAnalysis.drawdowns.map(d => d.value))

    return {
      minY: Math.min(minDrawdown * 1.1, -5), // At least show -5%
      maxY: 0,
      minX: 0,
      maxX: drawdownAnalysis.drawdowns.length - 1,
    }
  }, [drawdownAnalysis])

  // Convert data to SVG coordinates
  const toSvgX = index => {
    const width = 560
    const padding = 50
    if (chartBounds.maxX === chartBounds.minX) return padding
    return (
      padding +
      ((index - chartBounds.minX) / (chartBounds.maxX - chartBounds.minX)) * (width - padding - 20)
    )
  }

  const toSvgY = value => {
    const svgHeight = height - 40
    const padding = 20
    if (chartBounds.maxY === chartBounds.minY) return svgHeight / 2
    return (
      padding +
      ((chartBounds.maxY - value) / (chartBounds.maxY - chartBounds.minY)) * (svgHeight - padding)
    )
  }

  // Generate area path
  const generateAreaPath = useMemo(() => {
    if (!drawdownAnalysis) return ''

    let path = `M ${toSvgX(0)} ${toSvgY(0)}`

    // Top edge (at 0)
    for (let i = 0; i < drawdownAnalysis.drawdowns.length; i++) {
      path += ` L ${toSvgX(i)} ${toSvgY(drawdownAnalysis.drawdowns[i].value)}`
    }

    // Back along bottom
    path += ` L ${toSvgX(drawdownAnalysis.drawdowns.length - 1)} ${toSvgY(0)}`
    path += ' Z'

    return path
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawdownAnalysis, chartBounds, toSvgX, toSvgY])

  // Mouse handlers
  const handleMouseMove = e => {
    if (!svgRef.current || !drawdownAnalysis) return
    const rect = svgRef.current.getBoundingClientRect()
    const mouseX = e.clientX - rect.left
    const normalizedX = (mouseX - 50) / (rect.width - 70)
    const dataIndex = Math.max(
      0,
      Math.min(
        Math.floor(normalizedX * drawdownAnalysis.drawdowns.length),
        drawdownAnalysis.drawdowns.length - 1
      )
    )
    setHoveredIndex(dataIndex)
  }

  const handleMouseLeave = () => {
    setHoveredIndex(null)
  }

  if (!drawdownAnalysis || drawdownAnalysis.drawdowns.length < 2) {
    return (
      <div className="drawdown-chart empty">
        <Info size={24} />
        <p>Not enough data for drawdown analysis</p>
      </div>
    )
  }

  const hoveredData = hoveredIndex !== null ? drawdownAnalysis.drawdowns[hoveredIndex] : null

  return (
    <div className="drawdown-chart">
      {/* Stats Header */}
      <div className="drawdown-stats">
        <div className="stat-item danger">
          <TrendingDown size={14} />
          <span className="stat-label">Max Drawdown</span>
          <span className="stat-value">-{drawdownAnalysis.maxDrawdown.toFixed(1)}%</span>
        </div>
        <div className="stat-item">
          <Clock size={14} />
          <span className="stat-label">Avg Duration</span>
          <span className="stat-value">{drawdownAnalysis.avgDuration} days</span>
        </div>
        <div className="stat-item">
          <Clock size={14} />
          <span className="stat-label">Avg Recovery</span>
          <span className="stat-value">{drawdownAnalysis.avgRecovery} days</span>
        </div>
        {drawdownAnalysis.longestPeriod && (
          <div className="stat-item warning">
            <AlertTriangle size={14} />
            <span className="stat-label">Longest DD</span>
            <span className="stat-value">{drawdownAnalysis.longestPeriod.duration} days</span>
          </div>
        )}
      </div>

      {/* SVG Chart */}
      <svg
        ref={svgRef}
        viewBox={`0 0 600 ${height}`}
        className="drawdown-svg"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* Grid lines */}
        <g className="grid-lines">
          {[0, -10, -20, -30, -40, -50]
            .filter(v => v >= chartBounds.minY)
            .map(pct => (
              <g key={pct}>
                <line
                  x1="50"
                  y1={toSvgY(pct)}
                  x2="580"
                  y2={toSvgY(pct)}
                  stroke="var(--border-subtle)"
                  strokeDasharray={pct === 0 ? 'none' : '2,4'}
                  strokeWidth={pct === 0 ? 2 : 1}
                />
                <text
                  x="45"
                  y={toSvgY(pct)}
                  fill="var(--text-muted)"
                  fontSize="10"
                  textAnchor="end"
                  dominantBaseline="middle"
                >
                  {pct}%
                </text>
              </g>
            ))}
        </g>

        {/* Drawdown area */}
        {/* Gradient definition - moved before path for proper reference */}
        <defs>
          <linearGradient id="drawdownGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0.5" />
          </linearGradient>
        </defs>

        <path
          d={generateAreaPath}
          fill="url(#drawdownGradient)"
          stroke="rgba(239, 68, 68, 0.7)"
          strokeWidth="1"
          className="drawdown-area"
        />

        {/* Drawdown periods markers */}
        {drawdownAnalysis.periods.map((period, idx) => {
          // maxDDInPeriod calculated for potential tooltip use
          // const maxDDInPeriod = Math.min(...drawdownAnalysis.drawdowns.slice(period.startIdx, period.endIdx + 1).map(d => d.value))
          return (
            <rect
              key={idx}
              x={toSvgX(period.startIdx)}
              y={toSvgY(0) - 5}
              width={Math.max(toSvgX(period.endIdx) - toSvgX(period.startIdx), 2)}
              height={5}
              fill={period.ongoing ? 'var(--accent-orange)' : 'var(--accent-red)'}
              opacity="0.5"
              rx="2"
            />
          )
        })}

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
            <circle
              cx={toSvgX(hoveredIndex)}
              cy={toSvgY(hoveredData.value)}
              r="5"
              fill="var(--accent-red)"
              stroke="var(--bg-primary)"
              strokeWidth="2"
            />
          </>
        )}

        {/* X-axis labels */}
        <text x="50" y={height - 5} fill="var(--text-muted)" fontSize="10">
          {drawdownAnalysis.drawdowns[0]?.date}
        </text>
        <text x="560" y={height - 5} fill="var(--text-muted)" fontSize="10" textAnchor="end">
          {drawdownAnalysis.drawdowns[drawdownAnalysis.drawdowns.length - 1]?.date}
        </text>
      </svg>

      {/* Tooltip */}
      {hoveredData && (
        <div
          className="drawdown-tooltip"
          style={{ left: `${Math.min(toSvgX(hoveredIndex), 450)}px`, top: '80px' }}
        >
          <div className="tooltip-date">{hoveredData.date}</div>
          <div className="tooltip-row">
            <span className="label">Drawdown</span>
            <span className="value negative">{hoveredData.value.toFixed(2)}%</span>
          </div>
          <div className="tooltip-row">
            <span className="label">Equity</span>
            <span className="value">
              ${hoveredData.equity.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </div>
        </div>
      )}

      {/* Drawdown Periods Table */}
      {drawdownAnalysis.periods.length > 0 &&
        (() => {
          const ddTotalPages = Math.ceil(drawdownAnalysis.periods.length / DD_PAGE_SIZE)
          return (
            <div className="drawdown-periods">
              <h4>Drawdown Periods</h4>
              <div className="periods-table">
                <div className="periods-header">
                  <span>Start</span>
                  <span>End</span>
                  <span>Duration</span>
                  <span>Max DD</span>
                  <span>Recovery</span>
                </div>
                {drawdownAnalysis.periods
                  .slice(ddPage * DD_PAGE_SIZE, (ddPage + 1) * DD_PAGE_SIZE)
                  .map((period, idx) => {
                    const maxDD = ((period.peakValue - period.troughValue) / period.peakValue) * 100
                    return (
                      <div
                        key={ddPage * DD_PAGE_SIZE + idx}
                        className={`periods-row ${period.ongoing ? 'ongoing' : ''}`}
                      >
                        <span>{period.startDate}</span>
                        <span>{period.endDate}</span>
                        <span>{period.duration} days</span>
                        <span className="negative">-{maxDD.toFixed(1)}%</span>
                        <span className={period.ongoing ? 'warning' : ''}>
                          {period.ongoing ? 'Ongoing' : `${period.recoveryDays} days`}
                        </span>
                      </div>
                    )
                  })}
              </div>
              {ddTotalPages > 1 && (
                <div className="periods-pagination">
                  <button
                    className="periods-page-btn"
                    onClick={() => setDdPage(p => p - 1)}
                    disabled={ddPage === 0}
                  >
                    ← Prev
                  </button>
                  <span className="periods-page-info">
                    Page {ddPage + 1} of {ddTotalPages} ({drawdownAnalysis.periods.length} periods)
                  </span>
                  <button
                    className="periods-page-btn"
                    onClick={() => setDdPage(p => p + 1)}
                    disabled={ddPage >= ddTotalPages - 1}
                  >
                    Next →
                  </button>
                </div>
              )}
            </div>
          )
        })()}
    </div>
  )
}
