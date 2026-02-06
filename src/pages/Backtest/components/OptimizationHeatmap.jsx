import { useState, useMemo } from 'react'
import {
  Grid,
  TrendingUp,
  Award,
  Target,
  Info,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  BarChart3,
} from 'lucide-react'
import InfoTooltip from '../../../components/AIGuide/InfoTooltip'
import './OptimizationHeatmap.css'

/**
 * Parameter Optimization Heatmap Component
 * Displays optimization results as an interactive 2D heatmap
 * X-axis: first parameter, Y-axis: second parameter, Color: objective value
 */
export function OptimizationHeatmap({
  optimizationResults,
  objective = 'sharpeRatio',
  paramRanges,
  onSelectParams,
}) {
  const [isExpanded, setIsExpanded] = useState(true)
  const [hoveredCell, setHoveredCell] = useState(null)
  const [selectedCell, setSelectedCell] = useState(null)

  // Early return if no results
  if (
    !optimizationResults ||
    !optimizationResults.results ||
    optimizationResults.results.length === 0
  ) {
    return (
      <div className="optimization-heatmap">
        <div className="panel-header disabled">
          <Grid size={18} />
          <h3>Parameter Optimization</h3>
          <span className="no-data">No optimization data available</span>
        </div>
      </div>
    )
  }

  const { results, best, totalCombinations } = optimizationResults

  // Extract parameter names from results
  const paramNames = useMemo(() => {
    if (!results[0]?.params) return []
    return Object.keys(results[0].params).slice(0, 2) // Only use first 2 params for heatmap
  }, [results])

  // Build heatmap grid data
  const { grid, xValues, yValues, minValue, maxValue } = useMemo(() => {
    if (paramNames.length < 2) {
      // Single parameter - show as bar chart style
      const uniqueX = [...new Set(results.map(r => r.params[paramNames[0]]))].sort((a, b) => a - b)
      return {
        grid: null,
        xValues: uniqueX,
        yValues: [],
        minValue: Math.min(...results.map(r => r.objectiveValue).filter(v => v !== -Infinity)),
        maxValue: Math.max(...results.map(r => r.objectiveValue).filter(v => v !== -Infinity)),
      }
    }

    // Two parameters - build 2D grid
    const param1 = paramNames[0]
    const param2 = paramNames[1]

    const uniqueX = [...new Set(results.map(r => r.params[param1]))].sort((a, b) => a - b)
    const uniqueY = [...new Set(results.map(r => r.params[param2]))].sort((a, b) => a - b)

    // Create grid indexed by param values
    const gridMap = new Map()
    let min = Infinity
    let max = -Infinity

    results.forEach(r => {
      if (r.objectiveValue !== -Infinity && !r.error) {
        const key = `${r.params[param1]}_${r.params[param2]}`
        gridMap.set(key, r)
        min = Math.min(min, r.objectiveValue)
        max = Math.max(max, r.objectiveValue)
      }
    })

    // Build 2D array
    const gridArray = uniqueY.map(yVal =>
      uniqueX.map(xVal => {
        const key = `${xVal}_${yVal}`
        return gridMap.get(key) || null
      })
    )

    return {
      grid: gridArray,
      xValues: uniqueX,
      yValues: uniqueY,
      minValue: min === Infinity ? 0 : min,
      maxValue: max === -Infinity ? 1 : max,
    }
  }, [results, paramNames])

  // Get color for value using gradient
  const getColor = value => {
    if (value === null || value === undefined || value === -Infinity) {
      return 'rgba(128, 128, 128, 0.2)' // Gray for missing data
    }

    const range = maxValue - minValue
    if (range === 0) return 'rgba(59, 130, 246, 0.6)'

    const normalized = (value - minValue) / range

    // Color gradient: red (poor) -> yellow -> green (good)
    if (normalized < 0.25) {
      return `rgba(239, 68, 68, ${0.4 + normalized * 2})`
    } else if (normalized < 0.5) {
      return `rgba(245, 158, 11, ${0.5 + (normalized - 0.25) * 2})`
    } else if (normalized < 0.75) {
      return `rgba(132, 204, 22, ${0.5 + (normalized - 0.5) * 2})`
    } else {
      return `rgba(16, 185, 129, ${0.6 + (normalized - 0.75) * 1.6})`
    }
  }

  // Format objective label
  const objectiveLabels = {
    sharpeRatio: 'Sharpe Ratio',
    totalReturn: 'Total Return',
    calmarRatio: 'Calmar Ratio',
    sortinoRatio: 'Sortino Ratio',
    profitFactor: 'Profit Factor',
    winRate: 'Win Rate',
    maxDrawdown: 'Max Drawdown',
  }

  // Get top 5 results
  const topResults = results.filter(r => !r.error).slice(0, 5)

  // Calculate stability analysis for top 10 results
  const stabilityAnalysis = useMemo(() => {
    const topTen = results
      .filter(
        r => !r.error && typeof r.objectiveValue === 'number' && r.objectiveValue !== -Infinity
      )
      .slice(0, 10)
    if (topTen.length < 3) return null

    const values = topTen.map(r => r.objectiveValue)
    const mean = values.reduce((a, b) => a + b, 0) / values.length
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length
    const stdDev = Math.sqrt(variance)

    // Coefficient of Variation (CV): lower is more stable
    const coefficientOfVariation = mean !== 0 ? stdDev / Math.abs(mean) : 0

    // Stability score: 1 - CV, capped at 0-100
    const stabilityScore = Math.max(0, Math.min(100, (1 - coefficientOfVariation) * 100))

    // Detect overfitting risk: if small parameter changes cause large performance swings
    const isUnstable = coefficientOfVariation > 0.4 // More than 40% variation in top 10

    // Calculate parameter sensitivity (how much each param affects results)
    const paramSensitivity = {}
    paramNames.forEach(param => {
      const uniqueValues = [...new Set(topTen.map(r => r.params[param]))]
      if (uniqueValues.length >= 2) {
        // Group by param value and calculate avg objective for each
        const avgByValue = {}
        uniqueValues.forEach(val => {
          const matching = topTen.filter(r => r.params[param] === val)
          avgByValue[val] = matching.reduce((sum, r) => sum + r.objectiveValue, 0) / matching.length
        })
        const valueAvgs = Object.values(avgByValue)
        const paramRange = Math.max(...valueAvgs) - Math.min(...valueAvgs)
        paramSensitivity[param] = paramRange / (maxValue - minValue) // Normalize to 0-1
      }
    })

    return {
      stabilityScore,
      coefficientOfVariation,
      isUnstable,
      mean,
      stdDev,
      sampleSize: topTen.length,
      paramSensitivity,
    }
  }, [results, paramNames, maxValue, minValue])

  // Handle cell click
  const handleCellClick = result => {
    if (result && !result.error) {
      setSelectedCell(result)
      onSelectParams?.(result.params)
    }
  }

  // Format parameter value for display
  const formatParamLabel = name => {
    // Convert camelCase to Title Case with spaces
    return name.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase())
  }

  return (
    <div className="optimization-heatmap">
      <button className="panel-header" onClick={() => setIsExpanded(!isExpanded)}>
        <Grid size={18} />
        <h3>Parameter Optimization Heatmap</h3>
        <span className="combination-count">{totalCombinations.toLocaleString()} combinations</span>
        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {isExpanded && (
        <div className="panel-content">
          {/* Best Result Card */}
          {best && !best.error && (
            <div className="best-result-card">
              <div className="best-header">
                <Award size={20} />
                <span>Best Parameters</span>
                <span className="objective-badge">{objectiveLabels[objective] || objective}</span>
              </div>
              <div className="best-params">
                {Object.entries(best.params).map(([key, value]) => (
                  <div key={key} className="param-chip">
                    <span className="param-name">{formatParamLabel(key)}</span>
                    <span className="param-value">{value}</span>
                  </div>
                ))}
              </div>
              <div className="best-metrics">
                <div className="metric">
                  <span className="label">Objective</span>
                  <span className="value highlight">
                    {typeof best.objectiveValue === 'number'
                      ? best.objectiveValue.toFixed(2)
                      : 'N/A'}
                  </span>
                </div>
                {best.metrics && (
                  <>
                    <div className="metric">
                      <span className="label">Return</span>
                      <span
                        className={`value ${best.metrics.totalReturn >= 0 ? 'positive' : 'negative'}`}
                      >
                        {best.metrics.totalReturn?.toFixed(1)}%
                      </span>
                    </div>
                    <div className="metric">
                      <span className="label">Trades</span>
                      <span className="value">{best.metrics.totalTrades}</span>
                    </div>
                    <div className="metric">
                      <span className="label">Max DD</span>
                      <span className="value negative">
                        {best.metrics.maxDrawdown?.toFixed(1)}%
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Stability Analysis Section */}
          {stabilityAnalysis && (
            <div
              className={`stability-analysis ${stabilityAnalysis.isUnstable ? 'warning' : 'stable'}`}
            >
              <div className="stability-header">
                <BarChart3 size={16} />
                <span>Stability Analysis</span>
                {stabilityAnalysis.isUnstable && (
                  <span className="warning-badge">
                    <AlertTriangle size={12} />
                    Overfitting Risk
                  </span>
                )}
              </div>

              <div className="stability-content">
                {/* Stability Score */}
                <div className="stability-score">
                  <div className="score-bar">
                    <div
                      className="score-fill"
                      style={{ width: `${stabilityAnalysis.stabilityScore}%` }}
                    />
                  </div>
                  <span className="score-value">
                    {stabilityAnalysis.stabilityScore.toFixed(0)}% stable
                  </span>
                </div>

                <div className="stability-stats">
                  <div className="stat">
                    <span className="stat-label">Top 10 Mean</span>
                    <span className="stat-value">{stabilityAnalysis.mean.toFixed(2)}</span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Std Dev</span>
                    <span className="stat-value">{stabilityAnalysis.stdDev.toFixed(2)}</span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">CV</span>
                    <span className="stat-value">
                      {(stabilityAnalysis.coefficientOfVariation * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>

                {/* Parameter Sensitivity Bars */}
                {Object.keys(stabilityAnalysis.paramSensitivity).length > 0 && (
                  <div className="param-sensitivity">
                    <span className="sensitivity-title">Parameter Sensitivity</span>
                    {Object.entries(stabilityAnalysis.paramSensitivity).map(
                      ([param, sensitivity]) => (
                        <div key={param} className="sensitivity-row">
                          <span className="param-name">{formatParamLabel(param)}</span>
                          <div className="sensitivity-bar">
                            <div
                              className={`sensitivity-fill ${sensitivity > 0.5 ? 'high' : sensitivity > 0.25 ? 'medium' : 'low'}`}
                              style={{ width: `${Math.min(sensitivity * 100, 100)}%` }}
                            />
                          </div>
                          <span className="sensitivity-value">
                            {sensitivity > 0.5 ? 'High' : sensitivity > 0.25 ? 'Med' : 'Low'}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                )}

                {/* Warning Message */}
                {stabilityAnalysis.isUnstable && (
                  <div className="stability-warning">
                    <AlertTriangle size={14} />
                    <span>
                      High variance among top results suggests the strategy may be overfit. Small
                      parameter changes cause large performance swings.
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Heatmap Grid */}
          {grid && paramNames.length >= 2 && (
            <div className="heatmap-container">
              <div className="heatmap-header">
                <Target size={14} />
                <span>
                  {formatParamLabel(paramNames[0])} vs {formatParamLabel(paramNames[1])}
                </span>
                <InfoTooltip termKey="parameterOptimization" position="left" />
              </div>

              <div className="heatmap-wrapper">
                {/* Y-axis labels */}
                <div className="y-axis">
                  <span className="axis-label">{formatParamLabel(paramNames[1])}</span>
                  {yValues.map((yVal, idx) => (
                    <span key={idx} className="axis-value">
                      {yVal}
                    </span>
                  ))}
                </div>

                {/* Grid */}
                <div className="heatmap-grid">
                  {grid.map((row, yIdx) => (
                    <div key={yIdx} className="heatmap-row">
                      {row.map((cell, xIdx) => {
                        const isHovered = hoveredCell === `${xIdx}_${yIdx}`
                        const isSelected =
                          selectedCell &&
                          selectedCell.params[paramNames[0]] === xValues[xIdx] &&
                          selectedCell.params[paramNames[1]] === yValues[yIdx]
                        const isBest =
                          best &&
                          best.params[paramNames[0]] === xValues[xIdx] &&
                          best.params[paramNames[1]] === yValues[yIdx]

                        return (
                          <div
                            key={xIdx}
                            className={`heatmap-cell ${isHovered ? 'hovered' : ''} ${isSelected ? 'selected' : ''} ${isBest ? 'best' : ''}`}
                            style={{ backgroundColor: getColor(cell?.objectiveValue) }}
                            onMouseEnter={() => setHoveredCell(`${xIdx}_${yIdx}`)}
                            onMouseLeave={() => setHoveredCell(null)}
                            onClick={() => handleCellClick(cell)}
                            title={
                              cell
                                ? `${objectiveLabels[objective]}: ${cell.objectiveValue?.toFixed(2)}`
                                : 'No data'
                            }
                          >
                            {cell && !cell.error && (
                              <span className="cell-value">{cell.objectiveValue?.toFixed(1)}</span>
                            )}
                            {isBest && <div className="best-marker">★</div>}
                          </div>
                        )
                      })}
                    </div>
                  ))}

                  {/* X-axis labels */}
                  <div className="x-axis">
                    {xValues.map((xVal, idx) => (
                      <span key={idx} className="axis-value">
                        {xVal}
                      </span>
                    ))}
                    <span className="axis-label">{formatParamLabel(paramNames[0])}</span>
                  </div>
                </div>

                {/* Color Legend */}
                <div className="color-legend">
                  <span className="legend-label">Poor</span>
                  <div className="legend-gradient" />
                  <span className="legend-label">Good</span>
                </div>
              </div>
            </div>
          )}

          {/* Single Parameter Mode */}
          {(!grid || paramNames.length < 2) && paramNames.length === 1 && (
            <div className="single-param-chart">
              <div className="chart-header">
                <Target size={14} />
                <span>{formatParamLabel(paramNames[0])} Sensitivity</span>
              </div>
              <div className="bar-chart">
                {xValues.map((xVal, idx) => {
                  const result = results.find(r => r.params[paramNames[0]] === xVal)
                  const value = result?.objectiveValue || 0
                  const height = maxValue > 0 ? (value / maxValue) * 100 : 0

                  return (
                    <div key={idx} className="bar-container">
                      <div
                        className="bar"
                        style={{
                          height: `${Math.max(height, 2)}%`,
                          backgroundColor: getColor(value),
                        }}
                      />
                      <span className="bar-label">{xVal}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Top Results Table */}
          <div className="top-results">
            <div className="section-header">
              <TrendingUp size={14} />
              <span>Top 5 Parameter Combinations</span>
            </div>

            <div className="results-table">
              <div className="table-header">
                <span className="rank-col">Rank</span>
                {paramNames.map(name => (
                  <span key={name} className="param-col">
                    {formatParamLabel(name)}
                  </span>
                ))}
                <span className="metric-col">{objectiveLabels[objective]}</span>
                <span className="metric-col">Return</span>
                <span className="metric-col">Trades</span>
              </div>

              {topResults.map((result, idx) => (
                <div
                  key={idx}
                  className={`table-row ${selectedCell === result ? 'selected' : ''} ${idx === 0 ? 'best' : ''}`}
                  onClick={() => handleCellClick(result)}
                >
                  <span className="rank-col">
                    {idx === 0 ? <Award size={14} /> : `#${idx + 1}`}
                  </span>
                  {paramNames.map(name => (
                    <span key={name} className="param-col">
                      {result.params[name]}
                    </span>
                  ))}
                  <span className="metric-col highlight">{result.objectiveValue?.toFixed(2)}</span>
                  <span
                    className={`metric-col ${result.metrics?.totalReturn >= 0 ? 'positive' : 'negative'}`}
                  >
                    {result.metrics?.totalReturn?.toFixed(1)}%
                  </span>
                  <span className="metric-col">{result.metrics?.totalTrades}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Hovered Cell Details */}
          {hoveredCell && grid && (
            <div className="hover-details">
              <Info size={12} />
              <span>Click cell to select parameters</span>
            </div>
          )}

          {/* Selected Cell Actions */}
          {selectedCell && !selectedCell.error && (
            <div className="selected-actions">
              <button className="apply-btn" onClick={() => onSelectParams?.(selectedCell.params)}>
                Apply Selected Parameters
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default OptimizationHeatmap
