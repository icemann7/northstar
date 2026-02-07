import { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import { Grid, Info, TrendingUp, TrendingDown, ScatterChart } from 'lucide-react'

/**
 * ScatterPlotCanvas - Canvas-based scatter plot for return pairs
 * Renders X vs Y daily returns with regression line and quadrant coloring
 */
function ScatterPlotCanvas({ xReturns, yReturns, xLabel, yLabel }) {
  const canvasRef = useRef(null)
  const size = 220
  const padding = 32

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // High-DPI support
    const dpr = window.devicePixelRatio || 1
    canvas.width = size * dpr
    canvas.height = size * dpr
    canvas.style.width = `${size}px`
    canvas.style.height = `${size}px`
    ctx.scale(dpr, dpr)

    // Clear
    ctx.clearRect(0, 0, size, size)

    const n = Math.min(xReturns.length, yReturns.length)
    if (n < 2) return

    const x = xReturns.slice(0, n)
    const y = yReturns.slice(0, n)

    // Compute data bounds (symmetric around zero for clarity)
    const allVals = [...x, ...y]
    const absMax = Math.max(...allVals.map(Math.abs), 0.001)
    const bound = absMax * 1.15

    const plotW = size - 2 * padding
    const plotH = size - 2 * padding

    const toCanvasX = v => padding + ((v + bound) / (2 * bound)) * plotW
    const toCanvasY = v => padding + ((bound - v) / (2 * bound)) * plotH

    // Draw light grid quadrant shading
    const cx = toCanvasX(0)
    const cy = toCanvasY(0)

    // Q1: top-right (both positive) - faint green
    ctx.fillStyle = 'rgba(46, 204, 113, 0.04)'
    ctx.fillRect(cx, padding, padding + plotW - cx + padding - padding, cy - padding)
    // Q3: bottom-left (both negative) - faint red
    ctx.fillStyle = 'rgba(231, 76, 60, 0.04)'
    ctx.fillRect(padding, cy, cx - padding, padding + plotH - cy + padding - padding)

    // Draw grid lines
    ctx.strokeStyle = 'rgba(128, 128, 128, 0.15)'
    ctx.lineWidth = 0.5
    const gridSteps = 4
    for (let i = 0; i <= gridSteps; i++) {
      const frac = i / gridSteps
      const gx = padding + frac * plotW
      const gy = padding + frac * plotH
      ctx.beginPath()
      ctx.moveTo(gx, padding)
      ctx.lineTo(gx, padding + plotH)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(padding, gy)
      ctx.lineTo(padding + plotW, gy)
      ctx.stroke()
    }

    // Draw zero axes
    ctx.strokeStyle = 'rgba(128, 128, 128, 0.5)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(cx, padding)
    ctx.lineTo(cx, padding + plotH)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(padding, cy)
    ctx.lineTo(padding + plotW, cy)
    ctx.stroke()

    // Compute linear regression: y = a + b*x
    const meanX = x.reduce((s, v) => s + v, 0) / n
    const meanY = y.reduce((s, v) => s + v, 0) / n
    let ssxx = 0
    let ssxy = 0
    for (let i = 0; i < n; i++) {
      ssxx += (x[i] - meanX) * (x[i] - meanX)
      ssxy += (x[i] - meanX) * (y[i] - meanY)
    }
    const slope = ssxx === 0 ? 0 : ssxy / ssxx
    const intercept = meanY - slope * meanX

    // Draw regression line
    ctx.strokeStyle = 'rgba(52, 152, 219, 0.7)'
    ctx.lineWidth = 1.5
    ctx.setLineDash([4, 3])
    const regX1 = -bound
    const regY1 = intercept + slope * regX1
    const regX2 = bound
    const regY2 = intercept + slope * regX2
    ctx.beginPath()
    ctx.moveTo(toCanvasX(regX1), toCanvasY(regY1))
    ctx.lineTo(toCanvasX(regX2), toCanvasY(regY2))
    ctx.stroke()
    ctx.setLineDash([])

    // Draw data points
    for (let i = 0; i < n; i++) {
      const px = toCanvasX(x[i])
      const py = toCanvasY(y[i])

      // Color by quadrant
      let color
      if (x[i] >= 0 && y[i] >= 0) {
        color = 'rgba(46, 204, 113, 0.6)' // both positive - green
      } else if (x[i] < 0 && y[i] < 0) {
        color = 'rgba(231, 76, 60, 0.6)' // both negative - red
      } else {
        color = 'rgba(189, 147, 59, 0.5)' // mixed - amber/orange
      }

      ctx.beginPath()
      ctx.arc(px, py, 2.5, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
    }

    // Draw axis labels
    ctx.fillStyle = 'rgba(160, 160, 170, 0.9)'
    ctx.font = '10px system-ui, sans-serif'
    ctx.textAlign = 'center'
    // X-axis label
    ctx.fillText(xLabel, padding + plotW / 2, size - 4)
    // Y-axis label (rotated)
    ctx.save()
    ctx.translate(10, padding + plotH / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText(yLabel, 0, 0)
    ctx.restore()

    // Draw tick labels at bounds
    ctx.fillStyle = 'rgba(140, 140, 150, 0.7)'
    ctx.font = '8px system-ui, sans-serif'
    ctx.textAlign = 'center'
    // X-axis ticks
    const pctBound = (bound * 100).toFixed(1)
    ctx.fillText(`-${pctBound}%`, padding, size - 16)
    ctx.fillText(`${pctBound}%`, padding + plotW, size - 16)
    // Y-axis ticks
    ctx.textAlign = 'right'
    ctx.fillText(`${pctBound}%`, padding - 3, padding + 3)
    ctx.fillText(`-${pctBound}%`, padding - 3, padding + plotH + 3)

    // R-squared label
    const r = ssxx === 0 ? 0 : ssxy / Math.sqrt(ssxx * y.reduce((s, v) => s + (v - meanY) ** 2, 0))
    ctx.fillStyle = 'rgba(52, 152, 219, 0.8)'
    ctx.font = '9px system-ui, sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(`R\u00B2=${(r * r).toFixed(3)}`, padding + 2, padding + 12)
    ctx.fillText(`n=${n}`, padding + 2, padding + 23)
  }, [xReturns, yReturns, xLabel, yLabel, size, padding])

  useEffect(() => {
    draw()
  }, [draw])

  return (
    <div className="correlation-scatter">
      <div className="correlation-scatter-header">
        <ScatterChart size={12} />
        <span>Return Scatter Plot</span>
      </div>
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        aria-label={`Scatter plot of ${xLabel} vs ${yLabel} daily returns`}
        role="img"
      />
      <div className="correlation-scatter-legend">
        <span className="scatter-legend-item scatter-legend-green">Both +</span>
        <span className="scatter-legend-item scatter-legend-red">Both &minus;</span>
        <span className="scatter-legend-item scatter-legend-amber">Mixed</span>
      </div>
    </div>
  )
}

/**
 * Portfolio Correlation Heatmap Component
 * Displays correlation matrix as an interactive heatmap
 * with optional scatter plot for selected cell pairs
 */
export default function CorrelationHeatmap({
  correlationMatrix,
  symbols = [],
  returnData,
  title = 'Asset Correlation Matrix',
  height = 'auto',
}) {
  const [hoveredCell, setHoveredCell] = useState(null)
  const [selectedCell, setSelectedCell] = useState(null)

  // Extract symbols from matrix if not provided
  const matrixSymbols = useMemo(() => {
    if (symbols.length > 0) return symbols
    if (!correlationMatrix) return []
    return Object.keys(correlationMatrix)
  }, [correlationMatrix, symbols])

  // Convert matrix to array format for rendering
  const matrixData = useMemo(() => {
    if (!correlationMatrix || matrixSymbols.length === 0) return []

    return matrixSymbols.map(rowSymbol => ({
      symbol: rowSymbol,
      values: matrixSymbols.map(colSymbol => ({
        symbol: colSymbol,
        correlation: correlationMatrix[rowSymbol]?.[colSymbol] ?? 0,
      })),
    }))
  }, [correlationMatrix, matrixSymbols])

  // Calculate statistics
  const stats = useMemo(() => {
    if (!correlationMatrix || matrixSymbols.length < 2) return null

    const correlations = []
    for (let i = 0; i < matrixSymbols.length; i++) {
      for (let j = i + 1; j < matrixSymbols.length; j++) {
        const corr = correlationMatrix[matrixSymbols[i]]?.[matrixSymbols[j]] ?? 0
        correlations.push({
          pair: `${matrixSymbols[i]}/${matrixSymbols[j]}`,
          value: corr,
        })
      }
    }

    if (correlations.length === 0) return null

    const values = correlations.map(c => c.value)
    const avg = values.reduce((a, b) => a + b, 0) / values.length
    const sorted = [...correlations].sort((a, b) => b.value - a.value)

    return {
      average: avg,
      highest: sorted[0],
      lowest: sorted[sorted.length - 1],
      pairCount: correlations.length,
    }
  }, [correlationMatrix, matrixSymbols])

  // Get color for correlation value
  const getCorrelationColor = value => {
    // Color scale: red (negative) -> white (zero) -> green (positive)
    if (value >= 0.8) return 'rgba(46, 204, 113, 0.9)'
    if (value >= 0.6) return 'rgba(46, 204, 113, 0.7)'
    if (value >= 0.4) return 'rgba(46, 204, 113, 0.5)'
    if (value >= 0.2) return 'rgba(46, 204, 113, 0.3)'
    if (value > -0.2) return 'rgba(128, 128, 128, 0.2)'
    if (value > -0.4) return 'rgba(231, 76, 60, 0.3)'
    if (value > -0.6) return 'rgba(231, 76, 60, 0.5)'
    if (value > -0.8) return 'rgba(231, 76, 60, 0.7)'
    return 'rgba(231, 76, 60, 0.9)'
  }

  // Get text color based on background
  const getTextColor = value => {
    if (Math.abs(value) >= 0.6) return 'var(--text-primary)'
    return 'var(--text-secondary)'
  }

  // Get correlation interpretation
  const getCorrelationInterpretation = value => {
    if (value >= 0.8)
      return { label: 'Very Strong Positive', icon: TrendingUp, color: 'var(--accent-green)' }
    if (value >= 0.6)
      return { label: 'Strong Positive', icon: TrendingUp, color: 'var(--accent-green)' }
    if (value >= 0.4)
      return { label: 'Moderate Positive', icon: TrendingUp, color: 'var(--accent-green)' }
    if (value >= 0.2)
      return { label: 'Weak Positive', icon: TrendingUp, color: 'var(--text-muted)' }
    if (value > -0.2) return { label: 'No Correlation', icon: null, color: 'var(--text-muted)' }
    if (value > -0.4)
      return { label: 'Weak Negative', icon: TrendingDown, color: 'var(--text-muted)' }
    if (value > -0.6)
      return { label: 'Moderate Negative', icon: TrendingDown, color: 'var(--accent-red)' }
    if (value > -0.8)
      return { label: 'Strong Negative', icon: TrendingDown, color: 'var(--accent-red)' }
    return { label: 'Very Strong Negative', icon: TrendingDown, color: 'var(--accent-red)' }
  }

  if (!correlationMatrix || matrixSymbols.length === 0) {
    return (
      <div className="correlation-heatmap empty">
        <Info size={24} />
        <p>No correlation data available</p>
        <p className="hint">Run a multi-asset backtest to see correlation analysis</p>
      </div>
    )
  }

  if (matrixSymbols.length < 2) {
    return (
      <div className="correlation-heatmap empty">
        <Info size={24} />
        <p>Correlation requires multiple assets</p>
        <p className="hint">Select at least 2 symbols to see correlation analysis</p>
      </div>
    )
  }

  const cellInfo = hoveredCell || selectedCell

  return (
    <div className="correlation-heatmap" style={{ height }}>
      {/* Header */}
      <div className="heatmap-header">
        <div className="heatmap-title">
          <Grid size={16} />
          <span>{title}</span>
        </div>
        {stats && (
          <div className="heatmap-stats">
            <span className="stat">
              Avg:{' '}
              <strong
                style={{ color: stats.average >= 0 ? 'var(--accent-green)' : 'var(--accent-red)' }}
              >
                {stats.average.toFixed(2)}
              </strong>
            </span>
            <span className="stat">{matrixSymbols.length} assets</span>
          </div>
        )}
      </div>

      {/* Main content area */}
      <div className="heatmap-content">
        {/* Matrix Grid */}
        <div className="heatmap-matrix">
          {/* Column headers */}
          <div className="matrix-row header-row">
            <div className="matrix-cell corner-cell"></div>
            {matrixSymbols.map(symbol => (
              <div key={`header-${symbol}`} className="matrix-cell header-cell">
                {symbol}
              </div>
            ))}
          </div>

          {/* Data rows */}
          {matrixData.map((row, rowIndex) => (
            <div key={row.symbol} className="matrix-row">
              <div className="matrix-cell row-header">{row.symbol}</div>
              {row.values.map((cell, colIndex) => {
                const isDiagonal = rowIndex === colIndex
                const isHovered = hoveredCell?.row === rowIndex && hoveredCell?.col === colIndex
                const isSelected = selectedCell?.row === rowIndex && selectedCell?.col === colIndex

                return (
                  // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- element has role=button when interactive (non-diagonal)
                  <div
                    key={`${row.symbol}-${cell.symbol}`}
                    className={`matrix-cell data-cell ${isDiagonal ? 'diagonal' : ''} ${isHovered ? 'hovered' : ''} ${isSelected ? 'selected' : ''}`}
                    style={{
                      background: isDiagonal
                        ? 'var(--bg-tertiary)'
                        : getCorrelationColor(cell.correlation),
                      color: getTextColor(cell.correlation),
                    }}
                    role={isDiagonal ? undefined : 'button'}
                    tabIndex={isDiagonal ? undefined : 0}
                    onMouseEnter={() =>
                      !isDiagonal &&
                      setHoveredCell({
                        row: rowIndex,
                        col: colIndex,
                        rowSymbol: row.symbol,
                        colSymbol: cell.symbol,
                        correlation: cell.correlation,
                      })
                    }
                    onMouseLeave={() => setHoveredCell(null)}
                    onClick={() =>
                      !isDiagonal &&
                      setSelectedCell(
                        isSelected
                          ? null
                          : {
                              row: rowIndex,
                              col: colIndex,
                              rowSymbol: row.symbol,
                              colSymbol: cell.symbol,
                              correlation: cell.correlation,
                            }
                      )
                    }
                    onKeyDown={e => {
                      if (!isDiagonal && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault()
                        setSelectedCell(
                          isSelected
                            ? null
                            : {
                                row: rowIndex,
                                col: colIndex,
                                rowSymbol: row.symbol,
                                colSymbol: cell.symbol,
                                correlation: cell.correlation,
                              }
                        )
                      }
                    }}
                    aria-label={
                      isDiagonal
                        ? undefined
                        : `Correlation between ${row.symbol} and ${cell.symbol}: ${cell.correlation.toFixed(2)}`
                    }
                  >
                    {isDiagonal ? '1.00' : cell.correlation.toFixed(2)}
                  </div>
                )
              })}
            </div>
          ))}
        </div>

        {/* Info Panel */}
        <div className="heatmap-info">
          {cellInfo ? (
            <div className="cell-details">
              <div className="cell-pair">
                <span className="symbol">{cellInfo.rowSymbol}</span>
                <span className="separator">↔</span>
                <span className="symbol">{cellInfo.colSymbol}</span>
              </div>
              <div
                className="cell-value"
                style={{ color: getCorrelationInterpretation(cellInfo.correlation).color }}
              >
                {cellInfo.correlation >= 0 ? '+' : ''}
                {cellInfo.correlation.toFixed(4)}
              </div>
              <div className="cell-interpretation">
                {(() => {
                  const interp = getCorrelationInterpretation(cellInfo.correlation)
                  const IconComponent = interp.icon
                  return (
                    <>
                      {IconComponent && <IconComponent size={14} style={{ color: interp.color }} />}
                      <span style={{ color: interp.color }}>{interp.label}</span>
                    </>
                  )
                })()}
              </div>
              <div className="cell-explanation">
                {cellInfo.correlation >= 0.6 && 'These assets tend to move together'}
                {cellInfo.correlation >= 0.2 &&
                  cellInfo.correlation < 0.6 &&
                  'Some positive relationship'}
                {cellInfo.correlation > -0.2 &&
                  cellInfo.correlation < 0.2 &&
                  'Little to no relationship'}
                {cellInfo.correlation <= -0.2 &&
                  cellInfo.correlation > -0.6 &&
                  'Some negative relationship'}
                {cellInfo.correlation <= -0.6 && 'These assets tend to move opposite'}
              </div>

              {/* Scatter plot for selected cell */}
              {selectedCell &&
                returnData &&
                returnData[selectedCell.rowSymbol] &&
                returnData[selectedCell.colSymbol] && (
                  <ScatterPlotCanvas
                    xReturns={returnData[selectedCell.rowSymbol]}
                    yReturns={returnData[selectedCell.colSymbol]}
                    xLabel={selectedCell.rowSymbol}
                    yLabel={selectedCell.colSymbol}
                  />
                )}
            </div>
          ) : (
            <div className="cell-placeholder">
              <p>Hover over a cell to see details</p>
              {returnData && (
                <p className="scatter-hint">Click a cell to see return scatter plot</p>
              )}
            </div>
          )}

          {/* Summary Stats */}
          {stats && (
            <div className="correlation-summary">
              <div className="summary-item">
                <span className="label">Highest Correlation</span>
                <span className="pair">{stats.highest.pair}</span>
                <span className="value" style={{ color: 'var(--accent-green)' }}>
                  +{stats.highest.value.toFixed(2)}
                </span>
              </div>
              <div className="summary-item">
                <span className="label">Lowest Correlation</span>
                <span className="pair">{stats.lowest.pair}</span>
                <span
                  className="value"
                  style={{
                    color: stats.lowest.value < 0 ? 'var(--accent-red)' : 'var(--text-muted)',
                  }}
                >
                  {stats.lowest.value >= 0 ? '+' : ''}
                  {stats.lowest.value.toFixed(2)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Color Legend */}
      <div className="heatmap-legend">
        <span className="legend-label">Correlation:</span>
        <div className="legend-scale">
          <span className="scale-end">-1.0</span>
          <div className="scale-gradient"></div>
          <span className="scale-end">+1.0</span>
        </div>
        <div className="legend-labels">
          <span style={{ color: 'var(--accent-red)' }}>Negative</span>
          <span style={{ color: 'var(--text-muted)' }}>Neutral</span>
          <span style={{ color: 'var(--accent-green)' }}>Positive</span>
        </div>
      </div>
    </div>
  )
}
