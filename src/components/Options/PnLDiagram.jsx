import { useMemo, useState, useRef, useCallback } from 'react'
import {
  generatePnLDiagram,
  calculateBreakevens,
  calculateMaxProfitLoss,
} from '../../services/options/optionsPricing'
import { Info, TrendingUp, TrendingDown, Target } from 'lucide-react'

/**
 * P&L Diagram Component
 *
 * Visualizes profit/loss at expiration for options positions.
 * Enhanced with Robinhood-style interactive scrubber for touch/drag.
 */
export default function PnLDiagram({
  legs = [],
  currentPrice,
  height = 300,
  showAtExpiry: _showAtExpiry = true,
  showBreakevens = true,
}) {
  const [hoverPrice, setHoverPrice] = useState(null)
  const [scrubberPrice, setScrubberPrice] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const svgRef = useRef(null)

  // Generate P&L data points
  const pnlData = useMemo(() => {
    if (!legs.length || !currentPrice) return []
    return generatePnLDiagram(legs, currentPrice, 0.4, 200)
  }, [legs, currentPrice])

  // Calculate key metrics
  const metrics = useMemo(() => {
    if (!legs.length || !currentPrice) return null

    const breakevens = calculateBreakevens(legs, currentPrice)
    const { maxProfit, maxLoss, maxProfitPrice, maxLossPrice } = calculateMaxProfitLoss(
      legs,
      currentPrice
    )

    // Find P&L at current price
    const pnlAtCurrent = pnlData.find(p => Math.abs(p.price - currentPrice) < 0.5)?.pnl || 0

    return {
      breakevens,
      maxProfit,
      maxLoss,
      maxProfitPrice,
      maxLossPrice,
      pnlAtCurrent,
    }
  }, [legs, currentPrice, pnlData])

  // SVG dimensions
  const width = 600
  const padding = { top: 30, right: 60, bottom: 40, left: 60 }
  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom

  // Calculate scales
  const { xScale, yScale, xTicks, yTicks, minPrice, maxPrice } = useMemo(() => {
    if (!pnlData.length)
      return { xScale: () => 0, yScale: () => 0, xTicks: [], yTicks: [], minPrice: 0, maxPrice: 0 }

    const prices = pnlData.map(d => d.price)
    const pnls = pnlData.map(d => d.pnl)

    const minPrice = Math.min(...prices)
    const maxPrice = Math.max(...prices)
    const minPnl = Math.min(...pnls)
    const maxPnl = Math.max(...pnls)

    // Add padding to Y axis
    const yPadding = Math.abs(maxPnl - minPnl) * 0.1
    const yMin = minPnl - yPadding
    const yMax = maxPnl + yPadding

    const xScale = price => padding.left + ((price - minPrice) / (maxPrice - minPrice)) * chartWidth

    const yScale = pnl => padding.top + chartHeight - ((pnl - yMin) / (yMax - yMin)) * chartHeight

    // Generate ticks
    const xTicks = []
    const xStep = (maxPrice - minPrice) / 5
    for (let i = 0; i <= 5; i++) {
      xTicks.push(minPrice + i * xStep)
    }

    const yTicks = []
    const yStep = (yMax - yMin) / 5
    for (let i = 0; i <= 5; i++) {
      yTicks.push(yMin + i * yStep)
    }

    return { xScale, yScale, xTicks, yTicks, minPrice, maxPrice }
  }, [pnlData, chartWidth, chartHeight])

  // Convert screen X position to price
  const xToPrice = useCallback(
    clientX => {
      if (!svgRef.current || !pnlData.length) return null

      const rect = svgRef.current.getBoundingClientRect()
      const x = clientX - rect.left - padding.left

      if (x < 0 || x > chartWidth) return null

      const price = minPrice + (x / chartWidth) * (maxPrice - minPrice)

      // Find closest data point
      const closest = pnlData.reduce((prev, curr) =>
        Math.abs(curr.price - price) < Math.abs(prev.price - price) ? curr : prev
      )

      return closest
    },
    [pnlData, chartWidth, minPrice, maxPrice]
  )

  // Mouse/Touch event handlers for scrubber
  const handleStart = useCallback(
    clientX => {
      setIsDragging(true)
      const point = xToPrice(clientX)
      if (point) setScrubberPrice(point)
    },
    [xToPrice]
  )

  const handleMove = useCallback(
    clientX => {
      if (isDragging) {
        const point = xToPrice(clientX)
        if (point) setScrubberPrice(point)
      } else {
        // Hover behavior when not dragging
        const point = xToPrice(clientX)
        setHoverPrice(point)
      }
    },
    [isDragging, xToPrice]
  )

  const handleEnd = useCallback(() => {
    setIsDragging(false)
  }, [])

  // Mouse events
  const handleMouseDown = e => handleStart(e.clientX)
  const handleMouseMove = e => handleMove(e.clientX)
  const handleMouseUp = () => handleEnd()
  const handleMouseLeave = () => {
    handleEnd()
    setHoverPrice(null)
  }

  // Touch events
  const handleTouchStart = e => {
    e.preventDefault()
    handleStart(e.touches[0].clientX)
  }
  const handleTouchMove = e => {
    e.preventDefault()
    handleMove(e.touches[0].clientX)
  }
  const handleTouchEnd = () => handleEnd()

  // Active point (scrubber takes precedence over hover)
  const activePoint = scrubberPrice || hoverPrice

  // Generate path for P&L curve
  const pnlPath = useMemo(() => {
    if (!pnlData.length) return ''

    return pnlData
      .map((d, i) => {
        const x = xScale(d.price)
        const y = yScale(d.pnl)
        return `${i === 0 ? 'M' : 'L'} ${x} ${y}`
      })
      .join(' ')
  }, [pnlData, xScale, yScale])

  // Generate fill areas (profit in green, loss in red)
  const { profitPath, lossPath } = useMemo(() => {
    if (!pnlData.length) return { profitPath: '', lossPath: '' }

    const zeroY = yScale(0)

    const profitPoints = []
    const lossPoints = []

    // Find zero crossings and split data
    for (let i = 0; i < pnlData.length; i++) {
      const d = pnlData[i]
      const x = xScale(d.price)
      const y = yScale(d.pnl)

      if (d.pnl >= 0) {
        profitPoints.push({ x, y, pnl: d.pnl })
      } else {
        lossPoints.push({ x, y, pnl: d.pnl })
      }
    }

    // Create filled areas
    const createFillPath = points => {
      if (points.length < 2) return ''

      let path = `M ${points[0].x} ${zeroY}`
      for (const p of points) {
        path += ` L ${p.x} ${p.y}`
      }
      path += ` L ${points[points.length - 1].x} ${zeroY} Z`
      return path
    }

    return {
      profitPath: createFillPath(profitPoints),
      lossPath: createFillPath(lossPoints),
    }
  }, [pnlData, xScale, yScale])

  if (!legs.length) {
    return (
      <div className="pnl-diagram-empty">
        <Info size={24} />
        <p>Select options to view P&L diagram</p>
      </div>
    )
  }

  return (
    <div className="pnl-diagram">
      {/* Metrics Summary */}
      {metrics && (
        <div className="pnl-metrics">
          <div className="metric-card profit">
            <TrendingUp size={16} />
            <div>
              <span className="label">Max Profit</span>
              <span className="value">
                {metrics.maxProfit === 'Unlimited' ? 'Unlimited' : `$${metrics.maxProfit}`}
              </span>
            </div>
          </div>
          <div className="metric-card loss">
            <TrendingDown size={16} />
            <div>
              <span className="label">Max Loss</span>
              <span className="value">
                {metrics.maxLoss === 'Unlimited' ? 'Unlimited' : `$${Math.abs(metrics.maxLoss)}`}
              </span>
            </div>
          </div>
          {metrics.breakevens.length > 0 && (
            <div className="metric-card breakeven">
              <Target size={16} />
              <div>
                <span className="label">Breakeven{metrics.breakevens.length > 1 ? 's' : ''}</span>
                <span className="value">{metrics.breakevens.map(b => `$${b}`).join(', ')}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Chart */}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className={`pnl-chart ${isDragging ? 'dragging' : ''}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ touchAction: 'none' }}
      >
        {/* Grid lines */}
        <g className="grid-lines">
          {yTicks.map((tick, i) => (
            <line
              key={`y-${i}`}
              x1={padding.left}
              y1={yScale(tick)}
              x2={width - padding.right}
              y2={yScale(tick)}
              stroke="var(--border-subtle)"
              strokeDasharray="2,4"
            />
          ))}
          {xTicks.map((tick, i) => (
            <line
              key={`x-${i}`}
              x1={xScale(tick)}
              y1={padding.top}
              x2={xScale(tick)}
              y2={height - padding.bottom}
              stroke="var(--border-subtle)"
              strokeDasharray="2,4"
            />
          ))}
        </g>

        {/* Zero line */}
        <line
          x1={padding.left}
          y1={yScale(0)}
          x2={width - padding.right}
          y2={yScale(0)}
          stroke="var(--text-muted)"
          strokeWidth="1"
        />

        {/* Fill areas */}
        <path d={profitPath} fill="rgba(34, 197, 94, 0.2)" stroke="none" />
        <path d={lossPath} fill="rgba(239, 68, 68, 0.2)" stroke="none" />

        {/* P&L curve */}
        <path d={pnlPath} fill="none" stroke="var(--accent-primary)" strokeWidth="2" />

        {/* Current price marker */}
        {currentPrice && (
          <g className="current-price-marker">
            <line
              x1={xScale(currentPrice)}
              y1={padding.top}
              x2={xScale(currentPrice)}
              y2={height - padding.bottom}
              stroke="var(--accent-yellow)"
              strokeWidth="1"
              strokeDasharray="4,4"
            />
            <circle
              cx={xScale(currentPrice)}
              cy={yScale(metrics?.pnlAtCurrent || 0)}
              r="5"
              fill="var(--accent-yellow)"
            />
            <text
              x={xScale(currentPrice)}
              y={padding.top - 8}
              textAnchor="middle"
              fill="var(--accent-yellow)"
              fontSize="10"
            >
              Current: ${currentPrice.toFixed(2)}
            </text>
          </g>
        )}

        {/* Breakeven markers */}
        {showBreakevens &&
          metrics?.breakevens.map((be, i) => (
            <g key={`be-${i}`} className="breakeven-marker">
              <line
                x1={xScale(be)}
                y1={yScale(0) - 5}
                x2={xScale(be)}
                y2={yScale(0) + 5}
                stroke="var(--text-secondary)"
                strokeWidth="2"
              />
              <text
                x={xScale(be)}
                y={height - padding.bottom + 25}
                textAnchor="middle"
                fill="var(--text-secondary)"
                fontSize="9"
              >
                BE: ${be}
              </text>
            </g>
          ))}

        {/* Interactive scrubber */}
        {activePoint && (
          <g className={`pnl-scrubber ${isDragging ? 'active' : ''}`}>
            {/* Vertical line */}
            <line
              x1={xScale(activePoint.price)}
              y1={padding.top}
              x2={xScale(activePoint.price)}
              y2={height - padding.bottom}
              stroke={isDragging ? 'var(--accent-primary)' : 'var(--text-muted)'}
              strokeWidth={isDragging ? 2 : 1}
              strokeDasharray={isDragging ? 'none' : '2,2'}
            />

            {/* Scrubber handle (larger for touch) */}
            <circle
              cx={xScale(activePoint.price)}
              cy={yScale(activePoint.pnl)}
              r={isDragging ? 14 : 6}
              className="scrubber-handle"
              fill="var(--accent-primary)"
              stroke="var(--bg-primary)"
              strokeWidth="3"
            />

            {/* Info card */}
            <g
              transform={`translate(${xScale(activePoint.price)}, ${yScale(activePoint.pnl) - 45})`}
            >
              <rect
                x="-55"
                y="0"
                width="110"
                height="40"
                rx="6"
                fill="var(--bg-secondary)"
                stroke="var(--border-color)"
                strokeWidth="1"
                filter="drop-shadow(0 2px 8px rgba(0,0,0,0.3))"
              />
              <text
                x="0"
                y="16"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="11"
                fontWeight="500"
              >
                ${activePoint.price.toFixed(2)}
              </text>
              <text
                x="0"
                y="32"
                textAnchor="middle"
                fill={activePoint.pnl >= 0 ? 'var(--accent-success)' : 'var(--accent-red)'}
                fontSize="13"
                fontWeight="600"
              >
                {activePoint.pnl >= 0 ? '+' : ''}${activePoint.pnl.toFixed(2)}
              </text>
            </g>
          </g>
        )}

        {/* X axis labels */}
        {xTicks.map((tick, i) => (
          <text
            key={`x-label-${i}`}
            x={xScale(tick)}
            y={height - padding.bottom + 15}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="10"
          >
            ${tick.toFixed(0)}
          </text>
        ))}

        {/* Y axis labels */}
        {yTicks.map((tick, i) => (
          <text
            key={`y-label-${i}`}
            x={padding.left - 10}
            y={yScale(tick) + 4}
            textAnchor="end"
            fill="var(--text-muted)"
            fontSize="10"
          >
            ${tick.toFixed(0)}
          </text>
        ))}

        {/* Axis labels */}
        <text
          x={width / 2}
          y={height - 5}
          textAnchor="middle"
          fill="var(--text-secondary)"
          fontSize="11"
        >
          Underlying Price at Expiration
        </text>
        <text
          x={15}
          y={height / 2}
          textAnchor="middle"
          fill="var(--text-secondary)"
          fontSize="11"
          transform={`rotate(-90, 15, ${height / 2})`}
        >
          P&L ($)
        </text>

        {/* Drag hint (show on first hover) */}
        {!isDragging && !activePoint && (
          <text
            x={width / 2}
            y={height / 2}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="12"
            opacity="0.7"
          >
            Drag to explore P&L at different prices
          </text>
        )}
      </svg>

      {/* Position Summary */}
      <div className="position-summary">
        <h4>Position Legs</h4>
        <div className="legs-list">
          {legs.map((leg, i) => (
            <div key={i} className={`leg-item ${leg.type} ${leg.position}`}>
              <span className="leg-position">{leg.position.toUpperCase()}</span>
              <span className="leg-contracts">{leg.contracts || 1}x</span>
              <span className="leg-type">{leg.type.toUpperCase()}</span>
              <span className="leg-strike">${leg.strike}</span>
              <span className="leg-premium">@ ${leg.premium.toFixed(2)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
