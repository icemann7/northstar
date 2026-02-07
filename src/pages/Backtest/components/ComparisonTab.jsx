import { memo, useMemo } from 'react'
import { Award } from 'lucide-react'

const COMPARISON_COLORS = ['var(--accent-primary)', 'var(--accent-success)', 'var(--accent-purple)']

/**
 * ComparisonTab - Strategy comparison results
 */
export const ComparisonTab = memo(function ComparisonTab({ comparisonResults }) {
  // Memoize min/max across all strategies (avoids O(n*m) inside render loop)
  const { minVal, maxVal } = useMemo(() => {
    const allValues = comparisonResults.flatMap(r => r.equityWithDates?.map(e => e.value) || [])
    return {
      minVal: allValues.length ? Math.min(...allValues) : 0,
      maxVal: allValues.length ? Math.max(...allValues) : 1,
    }
  }, [comparisonResults])

  // Memoize best strategy by Sharpe ratio
  const bestStrategy = useMemo(
    () =>
      comparisonResults.reduce((a, b) => (a.metrics.sharpeRatio > b.metrics.sharpeRatio ? a : b)),
    [comparisonResults]
  )

  return (
    <div className="comparison-tab">
      {/* Comparison Metrics Table */}
      <div className="strategy-comparison-section">
        <h4>Strategy Performance Comparison</h4>
        <div className="strategy-comparison-wrapper">
          <table className="strategy-comparison-table">
            <thead>
              <tr>
                <th>Metric</th>
                {comparisonResults.map(res => (
                  <th key={res.strategyId}>{res.strategyName}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Total Return</td>
                {comparisonResults.map(res => (
                  <td
                    key={res.strategyId}
                    className={res.metrics.totalReturn >= 0 ? 'positive' : 'negative'}
                  >
                    {res.metrics.totalReturn >= 0 ? '+' : ''}
                    {res.metrics.totalReturn.toFixed(2)}%
                  </td>
                ))}
              </tr>
              <tr>
                <td>Sharpe Ratio</td>
                {comparisonResults.map(res => (
                  <td
                    key={res.strategyId}
                    className={
                      res.metrics.sharpeRatio >= 1
                        ? 'positive'
                        : res.metrics.sharpeRatio >= 0
                          ? ''
                          : 'negative'
                    }
                  >
                    {res.metrics.sharpeRatio.toFixed(2)}
                  </td>
                ))}
              </tr>
              <tr>
                <td>Max Drawdown</td>
                {comparisonResults.map(res => (
                  <td key={res.strategyId} className="negative">
                    -{res.metrics.maxDrawdown.toFixed(2)}%
                  </td>
                ))}
              </tr>
              <tr>
                <td>Win Rate</td>
                {comparisonResults.map(res => (
                  <td
                    key={res.strategyId}
                    className={res.metrics.winRate >= 50 ? 'positive' : 'negative'}
                  >
                    {res.metrics.winRate.toFixed(1)}%
                  </td>
                ))}
              </tr>
              <tr>
                <td>Profit Factor</td>
                {comparisonResults.map(res => (
                  <td
                    key={res.strategyId}
                    className={
                      res.metrics.profitFactor >= 1.5
                        ? 'positive'
                        : res.metrics.profitFactor >= 1
                          ? ''
                          : 'negative'
                    }
                  >
                    {res.metrics.profitFactor.toFixed(2)}
                  </td>
                ))}
              </tr>
              <tr>
                <td>Total Trades</td>
                {comparisonResults.map(res => (
                  <td key={res.strategyId}>{res.metrics.totalTrades}</td>
                ))}
              </tr>
              <tr>
                <td>Calmar Ratio</td>
                {comparisonResults.map(res => (
                  <td
                    key={res.strategyId}
                    className={
                      res.metrics.calmarRatio >= 1 && res.metrics.calmarRatio !== Infinity
                        ? 'positive'
                        : ''
                    }
                  >
                    {res.metrics.calmarRatio === Infinity
                      ? '∞'
                      : res.metrics.calmarRatio?.toFixed(2) || 'N/A'}
                  </td>
                ))}
              </tr>
              <tr>
                <td>Final Value</td>
                {comparisonResults.map(res => (
                  <td key={res.strategyId}>
                    $
                    {res.metrics.finalValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Overlaid Equity Curves */}
      <div className="chart-section">
        <h4>Equity Curves Comparison</h4>
        <div className="comparison-chart">
          <svg
            viewBox="0 0 800 350"
            className="comparison-equity-svg"
            role="img"
            aria-label="Equity curves comparison chart"
          >
            {/* Grid lines */}
            <g className="grid-lines">
              {[0, 1, 2, 3, 4].map(i => (
                <line
                  key={i}
                  x1="50"
                  y1={50 + i * 60}
                  x2="770"
                  y2={50 + i * 60}
                  stroke="var(--border-subtle)"
                  strokeDasharray="2,4"
                />
              ))}
            </g>

            {/* Equity curves for each strategy */}
            {comparisonResults.map((res, idx) => {
              if (!res.equityWithDates || res.equityWithDates.length < 2) return null
              const values = res.equityWithDates.map(e => e.value)
              const range = maxVal - minVal || 1

              const points = values
                .map((val, i) => {
                  const x = 50 + (i / (values.length - 1)) * 720
                  const y = 310 - ((val - minVal) / range) * 260
                  return `${x},${y}`
                })
                .join(' ')

              return (
                <polyline
                  key={res.strategyId}
                  points={points}
                  fill="none"
                  stroke={COMPARISON_COLORS[idx]}
                  strokeWidth="2"
                  opacity="0.8"
                />
              )
            })}

            {/* Legend */}
            {comparisonResults.map((res, idx) => (
              <g key={res.strategyId}>
                <rect
                  x={60 + idx * 200}
                  y="10"
                  width="12"
                  height="12"
                  fill={COMPARISON_COLORS[idx]}
                  rx="2"
                />
                <text x={76 + idx * 200} y="20" fill="var(--text-secondary)" fontSize="11">
                  {res.strategyName}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </div>

      {/* Best Strategy Summary */}
      <div className="comparison-summary">
        <div className="best-strategy-card">
          <Award size={24} />
          <div>
            <strong>Best Risk-Adjusted: {bestStrategy.strategyName}</strong>
            <span>
              Sharpe Ratio: {bestStrategy.metrics.sharpeRatio.toFixed(2)} | Return:{' '}
              {bestStrategy.metrics.totalReturn.toFixed(2)}%
            </span>
          </div>
        </div>
      </div>
    </div>
  )
})
