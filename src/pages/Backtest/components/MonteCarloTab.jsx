import { Suspense, lazy, memo, useMemo } from 'react'
import { AlertTriangle } from 'lucide-react'
import TabErrorBoundary from '../../../components/common/TabErrorBoundary'
import ChartErrorFallback from '../../../components/common/ChartErrorFallback'
import { formatCurrency } from '../../../utils/formatters'
import { generateHistogram } from '../../../services/backtest/monteCarlo'

const MonteCarloFanChart = lazy(() => import('../../../components/Backtest/MonteCarloFanChart'))

/**
 * MonteCarloTab - Monte Carlo simulation results
 */
export const MonteCarloTab = memo(function MonteCarloTab({ monteCarloResults, results, capital }) {
  // Early validation - check if monteCarloResults is valid
  if (!monteCarloResults || (!monteCarloResults.simulations && !monteCarloResults.error)) {
    return (
      <div className="montecarlo-tab">
        <div className="no-trades-message">
          <AlertTriangle size={24} />
          <h4>Monte Carlo Data Unavailable</h4>
          <p>Monte Carlo simulation results were not generated.</p>
        </div>
      </div>
    )
  }

  // Check for low trade count warning
  const tradeCount = results?.totalTrades || 0
  const showLowTradeWarning = tradeCount > 0 && tradeCount < 30

  // Memoize histogram data to avoid reprocessing 1000+ simulations every render
  const histogramBins = useMemo(() => {
    const sims = monteCarloResults?.simulations
    if (!sims || sims.length === 0) return null

    const returns = sims.map(s => s?.totalReturn).filter(r => typeof r === 'number' && !isNaN(r))

    if (returns.length === 0) return null

    const histogram = generateHistogram(returns, 20)
    if (!histogram || histogram.length === 0) return null

    const maxCount = Math.max(...histogram.map(h => h.count), 1)
    return { histogram, maxCount }
  }, [monteCarloResults?.simulations])

  if (monteCarloResults.error) {
    return (
      <div className="montecarlo-tab">
        <div className="no-trades-message">
          <AlertTriangle size={24} />
          <h4>Monte Carlo Error</h4>
          <p>{monteCarloResults.error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="montecarlo-tab">
      {/* Low Trade Count Warning */}
      {showLowTradeWarning && (
        <div className="mc-warning">
          <AlertTriangle size={16} />
          <span>
            <strong>Low sample size:</strong> Only {tradeCount} trades were used for this
            simulation. Monte Carlo results are more reliable with 30+ trades. Interpret confidence
            intervals with caution.
          </span>
        </div>
      )}

      {/* Monte Carlo Fan Chart */}
      <div className="mc-section">
        <TabErrorBoundary
          tabName="Monte Carlo Fan Chart"
          fallback={<ChartErrorFallback name="Monte Carlo Fan Chart" />}
        >
          <Suspense fallback={<div className="chart-loading">Loading chart...</div>}>
            <MonteCarloFanChart
              monteCarloResults={monteCarloResults}
              originalEquityCurve={results?.equityCurve}
              initialCapital={parseFloat(capital) || 10000}
              height={280}
            />
          </Suspense>
        </TabErrorBoundary>
      </div>

      <div className="mc-summary">
        <div className="mc-stat">
          <span className="mc-stat-label">Original Percentile</span>
          <span className="mc-stat-value">
            {monteCarloResults.percentileOfOriginal?.toFixed(0)}th
          </span>
        </div>
        <div className="mc-stat">
          <span className="mc-stat-label">Simulations</span>
          <span className="mc-stat-value">{monteCarloResults.simulations?.length || 0}</span>
        </div>
        <div className="mc-stat">
          <span className="mc-stat-label">Elapsed Time</span>
          <span className="mc-stat-value">
            {((monteCarloResults.elapsedMs || 0) / 1000).toFixed(1)}s
          </span>
        </div>
      </div>

      <div className="mc-section">
        <h4>Confidence Intervals (Final Value)</h4>
        <div className="confidence-intervals">
          {monteCarloResults.confidenceIntervals &&
            Object.entries(monteCarloResults.confidenceIntervals).map(([level, data]) => (
              <div key={level} className="ci-row">
                <span className="ci-level">{level}% CI</span>
                <span className="ci-range">
                  {formatCurrency(data.lower)} - {formatCurrency(data.upper)}
                </span>
              </div>
            ))}
        </div>
      </div>

      <div className="mc-section">
        <h4>Distribution Statistics</h4>
        <div className="stats-list">
          {monteCarloResults.statistics?.totalReturn && (
            <>
              <div className="stat-row">
                <span>Median Return</span>
                <span>{monteCarloResults.statistics.totalReturn.median?.toFixed(2)}%</span>
              </div>
              <div className="stat-row">
                <span>5th Percentile (Worst)</span>
                <span className="negative">
                  {monteCarloResults.statistics.totalReturn.percentile5?.toFixed(2)}%
                </span>
              </div>
              <div className="stat-row">
                <span>95th Percentile (Best)</span>
                <span className="positive">
                  {monteCarloResults.statistics.totalReturn.percentile95?.toFixed(2)}%
                </span>
              </div>
              <div className="stat-row">
                <span>Standard Deviation</span>
                <span>{monteCarloResults.statistics.totalReturn.std?.toFixed(2)}%</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Histogram visualization */}
      <div className="mc-section">
        <h4>Return Distribution</h4>
        <div className="mc-histogram">
          {histogramBins &&
            histogramBins.histogram.map((bin, i) => (
              <div key={i} className="histogram-bar-container">
                <div
                  className={`histogram-bar ${bin.binMid >= 0 ? 'positive' : 'negative'}`}
                  style={{ height: `${(bin.count / histogramBins.maxCount) * 100}%` }}
                  title={`${bin.binStart.toFixed(1)}% to ${bin.binEnd.toFixed(1)}%: ${bin.count} simulations`}
                />
              </div>
            ))}
        </div>
        <div className="histogram-labels">
          <span>{monteCarloResults.statistics?.totalReturn?.min?.toFixed(0)}%</span>
          <span>Return Distribution</span>
          <span>{monteCarloResults.statistics?.totalReturn?.max?.toFixed(0)}%</span>
        </div>
      </div>
    </div>
  )
})
