import { useState, useMemo } from 'react'
import { Grid, Info, TrendingUp, TrendingDown } from 'lucide-react'

/**
 * Portfolio Correlation Heatmap Component
 * Displays correlation matrix as an interactive heatmap
 */
export default function CorrelationHeatmap({
  correlationMatrix,
  symbols = [],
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
            </div>
          ) : (
            <div className="cell-placeholder">
              <p>Hover over a cell to see details</p>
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
