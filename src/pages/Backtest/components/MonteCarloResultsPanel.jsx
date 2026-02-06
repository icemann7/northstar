import { useState, useMemo } from 'react'
import {
  Shuffle,
  TrendingUp,
  AlertTriangle,
  BarChart2,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import InfoTooltip from '../../../components/AIGuide/InfoTooltip'
import { formatCurrency } from '../../../utils/formatters'
import './MonteCarloResultsPanel.css'

/**
 * Monte Carlo Results Panel
 * Displays results from Monte Carlo simulation including:
 * - Distribution histogram
 * - Percentile table
 * - Risk metrics (probability of profit, ruin, expected value)
 */
export function MonteCarloResultsPanel({ monteCarloResults, initialCapital }) {
  const [isExpanded, setIsExpanded] = useState(true)
  const [showHistogram, setShowHistogram] = useState(true)

  // Guard against missing or invalid data
  if (!monteCarloResults || monteCarloResults.error) {
    return (
      <div className="monte-carlo-panel">
        <div className="panel-header error">
          <Shuffle size={18} />
          <h3>Monte Carlo Simulation</h3>
          <span className="error-text">
            {monteCarloResults?.error || 'No simulation data available'}
          </span>
        </div>
      </div>
    )
  }

  // Guard against missing simulations array
  if (!monteCarloResults.simulations || monteCarloResults.simulations.length === 0) {
    return (
      <div className="monte-carlo-panel">
        <div className="panel-header error">
          <Shuffle size={18} />
          <h3>Monte Carlo Simulation</h3>
          <span className="error-text">
            No simulation data available. Run a backtest with Monte Carlo enabled to see results.
          </span>
        </div>
      </div>
    )
  }

  const {
    statistics,
    confidenceIntervals = {},
    riskOfRuin = 0,
    originalResult,
    percentileOfOriginal = 50,
  } = monteCarloResults

  // Guard against missing statistics - required for display
  // Check both top-level objects and required nested percentile properties
  const hasRequiredStats = stats => {
    if (!stats?.finalValue || !stats?.totalReturn || !stats?.maxDrawdown) return false
    const requiredKeys = ['percentile5', 'median', 'percentile95']
    return ['finalValue', 'totalReturn', 'maxDrawdown'].every(cat =>
      requiredKeys.every(key => typeof stats[cat]?.[key] === 'number')
    )
  }

  if (!hasRequiredStats(statistics)) {
    return (
      <div className="monte-carlo-panel">
        <div className="panel-header error">
          <Shuffle size={18} />
          <h3>Monte Carlo Simulation</h3>
          <span className="error-text">
            Simulation statistics unavailable. The simulation may not have completed properly.
          </span>
        </div>
      </div>
    )
  }

  // Calculate probability of profit (with safe defaults)
  const simulations = monteCarloResults.simulations
  const profitCount = simulations.filter(s => s?.totalReturn > 0).length
  const probabilityOfProfit = (profitCount / simulations.length) * 100

  // Memoize histogram data to avoid reprocessing on every render
  const histogramData = useMemo(() => {
    const returnValues = simulations
      .map(s => s?.totalReturn ?? 0)
      .filter(v => typeof v === 'number' && !isNaN(v))
    return generateHistogram(returnValues, 20)
  }, [simulations])

  const getPercentileClass = percentile => {
    if (percentile >= 75) return 'excellent'
    if (percentile >= 50) return 'good'
    if (percentile >= 25) return 'moderate'
    return 'poor'
  }

  const getRiskClass = ruin => {
    if (ruin < 5) return 'low'
    if (ruin < 15) return 'moderate'
    return 'high'
  }

  return (
    <div className="monte-carlo-panel">
      <button className="panel-header" onClick={() => setIsExpanded(!isExpanded)}>
        <Shuffle size={18} />
        <h3>Monte Carlo Simulation</h3>
        <span className="simulation-count">
          {monteCarloResults.simulations.length.toLocaleString()} iterations
        </span>
        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {isExpanded && (
        <div className="panel-content">
          {/* Key Metrics Summary */}
          <div className="mc-summary">
            <div className="summary-card positive">
              <div className="card-icon">
                <TrendingUp size={20} />
              </div>
              <div className="card-content">
                <span className="card-label">Probability of Profit</span>
                <span className="card-value">{probabilityOfProfit.toFixed(1)}%</span>
                <span className="card-detail">
                  {profitCount.toLocaleString()} of{' '}
                  {monteCarloResults.simulations.length.toLocaleString()} profitable
                </span>
              </div>
            </div>

            <div className={`summary-card ${getRiskClass(riskOfRuin)}`}>
              <div className="card-icon">
                <AlertTriangle size={20} />
              </div>
              <div className="card-content">
                <span className="card-label">Risk of Ruin (50% loss)</span>
                <span className="card-value">{riskOfRuin.toFixed(1)}%</span>
                <span className="card-detail">
                  {riskOfRuin < 5 ? 'Low risk' : riskOfRuin < 15 ? 'Moderate risk' : 'High risk'}
                </span>
              </div>
            </div>

            <div className={`summary-card ${getPercentileClass(percentileOfOriginal)}`}>
              <div className="card-icon">
                <BarChart2 size={20} />
              </div>
              <div className="card-content">
                <span className="card-label">Your Result Percentile</span>
                <span className="card-value">{percentileOfOriginal.toFixed(0)}th</span>
                <span className="card-detail">
                  {percentileOfOriginal >= 50 ? 'Above median' : 'Below median'}
                </span>
              </div>
            </div>
          </div>

          {/* Histogram Toggle */}
          <div className="histogram-section">
            <button className="histogram-toggle" onClick={() => setShowHistogram(!showHistogram)}>
              <BarChart2 size={14} />
              <span>Return Distribution</span>
              {showHistogram ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            {showHistogram && histogramData.length > 0 && (
              <div className="histogram-container">
                <div className="histogram">
                  {histogramData.map((bin, i) => {
                    const maxCount = Math.max(...histogramData.map(b => b.count), 1)
                    const height = (bin.count / maxCount) * 100
                    const isPositive = bin.midpoint > 0
                    const containsOriginal =
                      originalResult?.totalReturn >= bin.min &&
                      originalResult?.totalReturn < bin.max

                    return (
                      <div
                        key={i}
                        className={`histogram-bar ${isPositive ? 'positive' : 'negative'} ${containsOriginal ? 'original' : ''}`}
                        style={{ height: `${Math.max(height, 2)}%` }}
                        title={`${bin.min.toFixed(1)}% to ${bin.max.toFixed(1)}%: ${bin.count} simulations`}
                      >
                        {containsOriginal && <div className="original-marker">Your result</div>}
                      </div>
                    )
                  })}
                </div>
                <div className="histogram-labels">
                  <span>{histogramData[0]?.min?.toFixed(0) ?? 'N/A'}%</span>
                  <span>0%</span>
                  <span>{histogramData[histogramData.length - 1]?.max?.toFixed(0) ?? 'N/A'}%</span>
                </div>
              </div>
            )}
          </div>

          {/* Percentile Table */}
          <div className="percentile-section">
            <div className="section-header">
              <Info size={14} />
              <span>Outcome Distribution</span>
              <InfoTooltip termKey="monteCarlo" position="left" />
            </div>

            <div className="percentile-table">
              <div className="table-header">
                <span>Percentile</span>
                <span>Final Value</span>
                <span>Total Return</span>
                <span>Max Drawdown</span>
              </div>

              <div className="table-row pessimistic">
                <span className="percentile-label">5th (Pessimistic)</span>
                <span>{formatCurrency(statistics.finalValue.percentile5)}</span>
                <span className={statistics.totalReturn.percentile5 >= 0 ? 'positive' : 'negative'}>
                  {statistics.totalReturn.percentile5.toFixed(1)}%
                </span>
                <span className="negative">{statistics.maxDrawdown.percentile95.toFixed(1)}%</span>
              </div>

              <div className="table-row">
                <span className="percentile-label">25th</span>
                <span>{formatCurrency(statistics.finalValue.percentile25)}</span>
                <span
                  className={
                    (statistics.totalReturn.percentile5 + statistics.totalReturn.median) / 2 >= 0
                      ? 'positive'
                      : 'negative'
                  }
                >
                  {(
                    (statistics.totalReturn.percentile5 + statistics.totalReturn.median) /
                    2
                  ).toFixed(1)}
                  %
                </span>
                <span className="negative">-</span>
              </div>

              <div className="table-row median">
                <span className="percentile-label">50th (Median)</span>
                <span>{formatCurrency(statistics.finalValue.median)}</span>
                <span className={statistics.totalReturn.median >= 0 ? 'positive' : 'negative'}>
                  {statistics.totalReturn.median.toFixed(1)}%
                </span>
                <span className="negative">{statistics.maxDrawdown.median.toFixed(1)}%</span>
              </div>

              <div className="table-row">
                <span className="percentile-label">75th</span>
                <span>{formatCurrency(statistics.finalValue.percentile75)}</span>
                <span className="positive">
                  {(
                    (statistics.totalReturn.percentile95 + statistics.totalReturn.median) /
                    2
                  ).toFixed(1)}
                  %
                </span>
                <span className="negative">-</span>
              </div>

              <div className="table-row optimistic">
                <span className="percentile-label">95th (Optimistic)</span>
                <span>{formatCurrency(statistics.finalValue.percentile95)}</span>
                <span className="positive">{statistics.totalReturn.percentile95.toFixed(1)}%</span>
                <span className="negative">{statistics.maxDrawdown.percentile5.toFixed(1)}%</span>
              </div>

              {originalResult && (
                <div className="table-row original">
                  <span className="percentile-label">Your Actual Result</span>
                  <span className="highlight">
                    {formatCurrency(originalResult.finalValue ?? 0)}
                  </span>
                  <span
                    className={`highlight ${(originalResult.totalReturn ?? 0) >= 0 ? 'positive' : 'negative'}`}
                  >
                    {(originalResult.totalReturn ?? 0).toFixed(1)}%
                  </span>
                  <span className="highlight negative">
                    {(originalResult.maxDrawdown ?? 0).toFixed(1)}%
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Confidence Intervals */}
          {confidenceIntervals && Object.keys(confidenceIntervals).length > 0 && (
            <div className="confidence-section">
              <div className="section-header">
                <span>Confidence Intervals</span>
              </div>

              <div className="confidence-intervals">
                {Object.entries(confidenceIntervals).map(([level, interval]) => (
                  <div key={level} className="confidence-row">
                    <span className="confidence-level">{level}%</span>
                    <div className="confidence-range">
                      <span className="range-lower">{formatCurrency(interval?.lower ?? 0)}</span>
                      <div className="range-bar">
                        <div
                          className="range-fill"
                          style={{
                            width: '100%',
                          }}
                        />
                      </div>
                      <span className="range-upper">{formatCurrency(interval?.upper ?? 0)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Interpretation */}
          <div className="interpretation-section">
            <div className="interpretation-header">
              <Info size={14} />
              <span>What This Means</span>
            </div>
            <ul className="interpretation-list">
              <li
                className={
                  probabilityOfProfit >= 60
                    ? 'positive'
                    : probabilityOfProfit >= 40
                      ? 'neutral'
                      : 'negative'
                }
              >
                {probabilityOfProfit >= 60
                  ? `High probability of profit (${probabilityOfProfit.toFixed(0)}%) suggests the strategy is robust across different trade sequences.`
                  : probabilityOfProfit >= 40
                    ? `Moderate probability of profit (${probabilityOfProfit.toFixed(0)}%). Results depend significantly on trade ordering.`
                    : `Low probability of profit (${probabilityOfProfit.toFixed(0)}%). The strategy may be relying on lucky trade sequences.`}
              </li>
              <li
                className={riskOfRuin < 5 ? 'positive' : riskOfRuin < 15 ? 'neutral' : 'negative'}
              >
                {riskOfRuin < 5
                  ? `Very low risk of ruin (${riskOfRuin.toFixed(1)}%). Position sizing appears appropriate.`
                  : riskOfRuin < 15
                    ? `Moderate risk of ruin (${riskOfRuin.toFixed(1)}%). Consider reducing position sizes.`
                    : `High risk of ruin (${riskOfRuin.toFixed(1)}%). Strongly consider smaller position sizes.`}
              </li>
              <li className={percentileOfOriginal >= 50 ? 'positive' : 'neutral'}>
                {percentileOfOriginal >= 75
                  ? `Your actual result is in the top 25%, suggesting favorable trade timing.`
                  : percentileOfOriginal >= 50
                    ? `Your actual result is above median, which is a good sign.`
                    : `Your actual result is below median. Different trade sequences could have produced better results.`}
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Generate histogram data from values
 * Handles edge cases: empty arrays, single values, identical values
 */
function generateHistogram(values, bins = 20) {
  if (!values || values.length === 0) return []

  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min

  // Guard against division by zero when all values are identical
  if (range === 0) {
    return [
      {
        min: min,
        max: min,
        midpoint: min,
        count: values.length,
      },
    ]
  }

  const binWidth = range / bins

  const histogram = Array(bins)
    .fill(0)
    .map((_, i) => ({
      min: min + i * binWidth,
      max: min + (i + 1) * binWidth,
      midpoint: min + (i + 0.5) * binWidth,
      count: 0,
    }))

  for (const value of values) {
    const binIndex = Math.min(Math.floor((value - min) / binWidth), bins - 1)
    if (binIndex >= 0 && binIndex < bins) {
      histogram[binIndex].count++
    }
  }

  return histogram
}

export default MonteCarloResultsPanel
