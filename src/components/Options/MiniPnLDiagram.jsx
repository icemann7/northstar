import { useMemo } from 'react'
import { generatePnLDiagram } from '../../services/options/optionsPricing'

/**
 * Mini P&L Diagram for Strategy Template Cards
 *
 * Lightweight SVG payoff diagram without interactivity.
 * Shows basic profit/loss shape at expiration.
 */
export default function MiniPnLDiagram({
  legs = [],
  currentPrice = 100,
  width = 200,
  height = 80,
}) {
  // Generate simplified P&L data
  const pnlData = useMemo(() => {
    if (!legs.length || !currentPrice) return []
    try {
      return generatePnLDiagram(legs, currentPrice, 0.3, 50)
    } catch {
      return []
    }
  }, [legs, currentPrice])

  // Calculate scales and paths
  const { path, zeroY, profitPath, lossPath } = useMemo(() => {
    if (!pnlData.length) return { path: '', zeroY: height / 2, profitPath: '', lossPath: '' }

    const prices = pnlData.map(d => d.price)
    const pnls = pnlData.map(d => d.pnl)

    const minPrice = Math.min(...prices)
    const maxPrice = Math.max(...prices)
    const minPnl = Math.min(...pnls)
    const maxPnl = Math.max(...pnls)

    const padding = 8
    const chartWidth = width - padding * 2
    const chartHeight = height - padding * 2

    const xScale = price => padding + ((price - minPrice) / (maxPrice - minPrice)) * chartWidth

    const yPadding = Math.abs(maxPnl - minPnl) * 0.1 || 10
    const yMin = minPnl - yPadding
    const yMax = maxPnl + yPadding

    const yScale = pnl => padding + chartHeight - ((pnl - yMin) / (yMax - yMin)) * chartHeight

    const zeroY = yScale(0)

    // Main path
    const path = pnlData
      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xScale(d.price)} ${yScale(d.pnl)}`)
      .join(' ')

    // Create fill paths for profit and loss zones
    const createFillPath = (points, isProfit) => {
      if (points.length < 2) return ''
      const filteredPoints = points.filter(d => (isProfit ? d.pnl >= 0 : d.pnl < 0))
      if (filteredPoints.length < 2) return ''

      let p = `M ${xScale(filteredPoints[0].price)} ${zeroY}`
      filteredPoints.forEach(d => {
        p += ` L ${xScale(d.price)} ${yScale(d.pnl)}`
      })
      p += ` L ${xScale(filteredPoints[filteredPoints.length - 1].price)} ${zeroY} Z`
      return p
    }

    return {
      path,
      zeroY,
      profitPath: createFillPath(pnlData, true),
      lossPath: createFillPath(pnlData, false),
    }
  }, [pnlData, width, height])

  if (!legs.length || !pnlData.length) {
    return (
      <div className="mini-pnl-empty" style={{ width, height }}>
        <span>No data</span>
      </div>
    )
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="mini-pnl-diagram"
      preserveAspectRatio="xMidYMid meet"
    >
      {/* Zero line */}
      <line
        x1="8"
        y1={zeroY}
        x2={width - 8}
        y2={zeroY}
        stroke="var(--border-color)"
        strokeWidth="1"
        strokeDasharray="2,2"
      />

      {/* Profit fill */}
      {profitPath && <path d={profitPath} fill="rgba(34, 197, 94, 0.2)" stroke="none" />}

      {/* Loss fill */}
      {lossPath && <path d={lossPath} fill="rgba(239, 68, 68, 0.2)" stroke="none" />}

      {/* P&L curve */}
      <path
        d={path}
        fill="none"
        stroke="var(--accent-primary)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
