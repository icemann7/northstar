import { useState, useRef, useMemo, useCallback } from 'react'
import { ZoomIn, ZoomOut, RotateCcw, TrendingUp, TrendingDown } from 'lucide-react'

/**
 * Interactive Equity Curve Component
 * Zoomable, pannable equity chart with trade markers and drawdown shading
 */
export default function InteractiveEquityCurve({
  equityCurve,
  equityWithDates,
  trades = [],
  benchmarkEquity = null,
  initialCapital = 10000,
  showDrawdown = true,
  showTradeMarkers = true,
  showBenchmark = true,
  height = 300
}) {
  const [viewRange, setViewRange] = useState({ start: 0, end: 1 })
  const [hoveredIndex, setHoveredIndex] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState(null)
  const svgRef = useRef(null)

  // Calculate visible data based on view range
  const visibleData = useMemo(() => {
    if (!equityCurve || equityCurve.length === 0) return []

    const startIdx = Math.floor(viewRange.start * equityCurve.length)
    const endIdx = Math.ceil(viewRange.end * equityCurve.length)

    return equityCurve.slice(startIdx, endIdx)
  }, [equityCurve, viewRange])

  const visibleDates = useMemo(() => {
    if (!equityWithDates || equityWithDates.length === 0) return []

    const startIdx = Math.floor(viewRange.start * equityWithDates.length)
    const endIdx = Math.ceil(viewRange.end * equityWithDates.length)

    return equityWithDates.slice(startIdx, endIdx)
  }, [equityWithDates, viewRange])

  // Calculate drawdown series
  const drawdownData = useMemo(() => {
    if (!visibleData || visibleData.length === 0) return []

    const drawdowns = []
    let peak = visibleData[0]

    for (const value of visibleData) {
      if (value > peak) peak = value
      const drawdown = ((value - peak) / peak) * 100
      drawdowns.push(drawdown)
    }

    return drawdowns
  }, [visibleData])

  // Calculate chart bounds
  const chartBounds = useMemo(() => {
    if (!visibleData || visibleData.length === 0) {
      return { minY: 0, maxY: 100, minX: 0, maxX: 100 }
    }

    let minY = Math.min(...visibleData)
    let maxY = Math.max(...visibleData)

    // Include benchmark if visible
    if (showBenchmark && benchmarkEquity) {
      const startIdx = Math.floor(viewRange.start * benchmarkEquity.length)
      const endIdx = Math.ceil(viewRange.end * benchmarkEquity.length)
      const visibleBenchmark = benchmarkEquity.slice(startIdx, endIdx)

      if (visibleBenchmark.length > 0) {
        minY = Math.min(minY, ...visibleBenchmark)
        maxY = Math.max(maxY, ...visibleBenchmark)
      }
    }

    // Add padding
    const padding = (maxY - minY) * 0.1
    return {
      minY: minY - padding,
      maxY: maxY + padding,
      minX: 0,
      maxX: visibleData.length - 1
    }
  }, [visibleData, benchmarkEquity, showBenchmark, viewRange])

  // Convert data coordinates to SVG coordinates
  const toSvgX = useCallback((index) => {
    const width = 560
    const padding = 20
    if (chartBounds.maxX === chartBounds.minX) return padding
    return padding + ((index - chartBounds.minX) / (chartBounds.maxX - chartBounds.minX)) * (width - 2 * padding)
  }, [chartBounds])

  const toSvgY = useCallback((value) => {
    const svgHeight = height - 40
    const padding = 20
    if (chartBounds.maxY === chartBounds.minY) return svgHeight / 2
    return padding + ((chartBounds.maxY - value) / (chartBounds.maxY - chartBounds.minY)) * (svgHeight - 2 * padding)
  }, [chartBounds, height])

  // Generate equity curve path
  const equityPath = useMemo(() => {
    if (!visibleData || visibleData.length === 0) return ''

    return visibleData.map((value, i) =>
      `${i === 0 ? 'M' : 'L'} ${toSvgX(i)} ${toSvgY(value)}`
    ).join(' ')
  }, [visibleData, toSvgX, toSvgY])

  // Generate benchmark path
  const benchmarkPath = useMemo(() => {
    if (!showBenchmark || !benchmarkEquity) return ''

    const startIdx = Math.floor(viewRange.start * benchmarkEquity.length)
    const endIdx = Math.ceil(viewRange.end * benchmarkEquity.length)
    const visibleBenchmark = benchmarkEquity.slice(startIdx, endIdx)

    if (visibleBenchmark.length === 0) return ''

    return visibleBenchmark.map((value, i) =>
      `${i === 0 ? 'M' : 'L'} ${toSvgX(i)} ${toSvgY(value)}`
    ).join(' ')
  }, [benchmarkEquity, showBenchmark, viewRange, toSvgX, toSvgY])

  // Generate drawdown area path
  const drawdownPath = useMemo(() => {
    if (!showDrawdown || !drawdownData || drawdownData.length === 0) return ''

    // Convert drawdown percentage to Y position (scaled to show in bottom portion)
    const drawdownToY = (dd, index) => {
      const baseY = toSvgY(visibleData[index])
      // Scale drawdown to show as shading below the equity line
      const ddHeight = Math.abs(dd) * 2 // Scale factor for visibility
      return baseY + ddHeight
    }

    // Create closed path for area fill
    let path = `M ${toSvgX(0)} ${toSvgY(visibleData[0])}`

    // Top edge (equity line)
    for (let i = 1; i < visibleData.length; i++) {
      path += ` L ${toSvgX(i)} ${toSvgY(visibleData[i])}`
    }

    // Bottom edge (drawdown depth)
    for (let i = visibleData.length - 1; i >= 0; i--) {
      const ddY = drawdownToY(drawdownData[i], i)
      path += ` L ${toSvgX(i)} ${ddY}`
    }

    path += ' Z'
    return path
  }, [showDrawdown, drawdownData, visibleData, toSvgX, toSvgY])

  // Map trades to visible range
  const visibleTrades = useMemo(() => {
    if (!showTradeMarkers || !trades || !equityWithDates) return []

    const startIdx = Math.floor(viewRange.start * equityWithDates.length)
    const endIdx = Math.ceil(viewRange.end * equityWithDates.length)

    const visibleDateRange = equityWithDates.slice(startIdx, endIdx)
    if (visibleDateRange.length === 0) return []

    const startDate = new Date(visibleDateRange[0].date)
    const endDate = new Date(visibleDateRange[visibleDateRange.length - 1].date)

    return trades
      .filter(trade => {
        const tradeDate = new Date(trade.executionDate)
        return tradeDate >= startDate && tradeDate <= endDate
      })
      .map(trade => {
        const tradeDate = new Date(trade.executionDate)
        // Find index in visible data
        const index = visibleDateRange.findIndex(d =>
          new Date(d.date).toDateString() === tradeDate.toDateString()
        )
        if (index === -1) return null

        return {
          ...trade,
          x: toSvgX(index),
          y: toSvgY(visibleData[index] || initialCapital)
        }
      })
      .filter(t => t !== null)
  }, [showTradeMarkers, trades, equityWithDates, viewRange, visibleData, toSvgX, toSvgY, initialCapital])

  // Zoom handlers
  const handleZoomIn = () => {
    const center = (viewRange.start + viewRange.end) / 2
    const newHalfWidth = (viewRange.end - viewRange.start) / 4
    setViewRange({
      start: Math.max(0, center - newHalfWidth),
      end: Math.min(1, center + newHalfWidth)
    })
  }

  const handleZoomOut = () => {
    const center = (viewRange.start + viewRange.end) / 2
    const newHalfWidth = (viewRange.end - viewRange.start)
    setViewRange({
      start: Math.max(0, center - newHalfWidth),
      end: Math.min(1, center + newHalfWidth)
    })
  }

  const handleReset = () => {
    setViewRange({ start: 0, end: 1 })
  }

  // Mouse event handlers for pan
  const handleMouseDown = (e) => {
    if (!svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    setIsDragging(true)
    setDragStart({
      x: e.clientX - rect.left,
      range: { ...viewRange }
    })
  }

  const handleMouseMove = (e) => {
    if (!svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const mouseX = e.clientX - rect.left

    // Update hover index for tooltip
    const normalizedX = mouseX / rect.width
    const dataIndex = Math.floor(normalizedX * visibleData.length)
    if (dataIndex >= 0 && dataIndex < visibleData.length) {
      setHoveredIndex(dataIndex)
    }

    // Handle dragging for pan
    if (isDragging && dragStart) {
      const dx = (mouseX - dragStart.x) / rect.width
      const rangeWidth = dragStart.range.end - dragStart.range.start
      const newStart = Math.max(0, Math.min(1 - rangeWidth, dragStart.range.start - dx * rangeWidth))
      setViewRange({
        start: newStart,
        end: newStart + rangeWidth
      })
    }
  }

  const handleMouseUp = () => {
    setIsDragging(false)
    setDragStart(null)
  }

  const handleMouseLeave = () => {
    setHoveredIndex(null)
    setIsDragging(false)
    setDragStart(null)
  }

  // Calculate tooltip data
  const tooltipData = useMemo(() => {
    if (hoveredIndex === null || !visibleData[hoveredIndex]) return null

    const value = visibleData[hoveredIndex]
    const date = visibleDates[hoveredIndex]?.date || ''
    const returnPct = ((value - initialCapital) / initialCapital) * 100
    const drawdown = drawdownData[hoveredIndex] || 0

    return {
      x: toSvgX(hoveredIndex),
      y: toSvgY(value),
      value,
      date,
      returnPct,
      drawdown
    }
  }, [hoveredIndex, visibleData, visibleDates, initialCapital, drawdownData, toSvgX, toSvgY])

  if (!equityCurve || equityCurve.length === 0) {
    return (
      <div className="interactive-equity-curve empty">
        <p>No equity data available</p>
      </div>
    )
  }

  const totalReturn = ((equityCurve[equityCurve.length - 1] - initialCapital) / initialCapital) * 100
  const isPositive = totalReturn >= 0

  return (
    <div className="interactive-equity-curve">
      {/* Chart header */}
      <div className="equity-chart-header">
        <div className="chart-title">
          <span>Portfolio Value</span>
          <span className={`total-return ${isPositive ? 'positive' : 'negative'}`}>
            {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            {isPositive ? '+' : ''}{totalReturn.toFixed(2)}%
          </span>
        </div>
        <div className="chart-controls">
          <button onClick={handleZoomIn} title="Zoom In" aria-label="Zoom In">
            <ZoomIn size={16} />
          </button>
          <button onClick={handleZoomOut} title="Zoom Out" aria-label="Zoom Out">
            <ZoomOut size={16} />
          </button>
          <button onClick={handleReset} title="Reset View" aria-label="Reset View">
            <RotateCcw size={16} />
          </button>
        </div>
      </div>

      {/* SVG Chart */}
      <svg
        ref={svgRef}
        viewBox={`0 0 600 ${height}`}
        className="equity-svg"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        style={{ cursor: isDragging ? 'grabbing' : 'crosshair' }}
      >
        {/* Grid lines */}
        <g className="grid-lines">
          {[0, 0.25, 0.5, 0.75, 1].map(pct => (
            <line
              key={pct}
              x1="20"
              y1={20 + pct * (height - 60)}
              x2="580"
              y2={20 + pct * (height - 60)}
              stroke="var(--border-subtle)"
              strokeDasharray="2,4"
            />
          ))}
        </g>

        {/* Drawdown shading */}
        {showDrawdown && drawdownPath && (
          <path
            d={drawdownPath}
            fill="rgba(239, 68, 68, 0.35)"
            stroke="rgba(239, 68, 68, 0.6)"
            strokeWidth="1"
            className="drawdown-area"
          />
        )}

        {/* Benchmark line */}
        {showBenchmark && benchmarkPath && (
          <path
            d={benchmarkPath}
            fill="none"
            stroke="var(--text-muted)"
            strokeWidth="1.5"
            strokeDasharray="4,3"
            className="benchmark-line"
          />
        )}

        {/* Equity curve line */}
        <path
          d={equityPath}
          fill="none"
          stroke={isPositive ? 'var(--accent-green)' : 'var(--accent-red)'}
          strokeWidth="2"
          className="equity-line"
        />

        {/* Trade markers */}
        {showTradeMarkers && visibleTrades.map((trade, i) => (
          <g key={i} className={`trade-marker ${trade.type.toLowerCase()}`}>
            {trade.type === 'BUY' ? (
              <polygon
                points={`${trade.x},${trade.y - 10} ${trade.x - 6},${trade.y} ${trade.x + 6},${trade.y}`}
                fill="var(--accent-green)"
              />
            ) : (
              <polygon
                points={`${trade.x},${trade.y + 10} ${trade.x - 6},${trade.y} ${trade.x + 6},${trade.y}`}
                fill="var(--accent-red)"
              />
            )}
          </g>
        ))}

        {/* Hover crosshair and tooltip */}
        {tooltipData && (
          <>
            <line
              x1={tooltipData.x}
              y1="20"
              x2={tooltipData.x}
              y2={height - 20}
              stroke="var(--text-muted)"
              strokeDasharray="2,2"
              strokeOpacity="0.5"
            />
            <circle
              cx={tooltipData.x}
              cy={tooltipData.y}
              r="5"
              fill={isPositive ? 'var(--accent-green)' : 'var(--accent-red)'}
              stroke="var(--bg-primary)"
              strokeWidth="2"
            />
          </>
        )}

        {/* Y-axis labels */}
        <g className="y-axis">
          {[chartBounds.maxY, (chartBounds.maxY + chartBounds.minY) / 2, chartBounds.minY].map((val, i) => (
            <text
              key={i}
              x="15"
              y={20 + i * ((height - 60) / 2)}
              fill="var(--text-muted)"
              fontSize="10"
              textAnchor="end"
              dominantBaseline="middle"
            >
              ${(val / 1000).toFixed(1)}k
            </text>
          ))}
        </g>
      </svg>

      {/* Tooltip */}
      {tooltipData && (
        <div
          className="equity-tooltip"
          style={{
            left: `${Math.min(tooltipData.x, 500)}px`,
            top: '40px'
          }}
        >
          <div className="tooltip-date">{tooltipData.date}</div>
          <div className="tooltip-value">${tooltipData.value.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
          <div className={`tooltip-return ${tooltipData.returnPct >= 0 ? 'positive' : 'negative'}`}>
            {tooltipData.returnPct >= 0 ? '+' : ''}{tooltipData.returnPct.toFixed(2)}%
          </div>
          {tooltipData.drawdown < 0 && (
            <div className="tooltip-drawdown">
              DD: {tooltipData.drawdown.toFixed(2)}%
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="equity-legend">
        <span className="legend-item">
          <span className="legend-color" style={{ background: isPositive ? 'var(--accent-green)' : 'var(--accent-red)' }}></span>
          Strategy
        </span>
        {showBenchmark && benchmarkEquity && (
          <span className="legend-item">
            <span className="legend-color dashed" style={{ background: 'var(--text-muted)' }}></span>
            Benchmark
          </span>
        )}
        {showDrawdown && (
          <span className="legend-item">
            <span className="legend-color" style={{ background: 'rgba(239, 68, 68, 0.45)' }}></span>
            Drawdown
          </span>
        )}
        {showTradeMarkers && (
          <>
            <span className="legend-item">
              <span className="legend-marker buy">▲</span>
              Buy
            </span>
            <span className="legend-item">
              <span className="legend-marker sell">▼</span>
              Sell
            </span>
          </>
        )}
      </div>
    </div>
  )
}
