import { TrendingUp, TrendingDown, Minus, Info, Award, BarChart3 } from 'lucide-react'
import InfoTooltip from '../../../components/AIGuide/InfoTooltip'
import './BenchmarkComparison.css'

/**
 * Benchmark Comparison Component
 * Shows side-by-side comparison of strategy vs benchmark (SPY)
 */
export function BenchmarkComparison({ comparison }) {
  if (!comparison) return null

  const { strategy, benchmark, comparison: metrics, winners, interpretation } = comparison

  const getWinnerIcon = winner => {
    switch (winner) {
      case 'strategy':
        return <TrendingUp size={14} className="winner-icon strategy" />
      case 'benchmark':
        return <TrendingDown size={14} className="winner-icon benchmark" />
      default:
        return <Minus size={14} className="winner-icon tie" />
    }
  }

  const formatValue = (value, suffix = '%') => {
    if (value === null || value === undefined) return 'N/A'
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}${suffix}`
  }

  const formatRatio = value => {
    if (value === null || value === undefined) return 'N/A'
    return value.toFixed(2)
  }

  return (
    <div className="benchmark-comparison">
      <div className="comparison-header">
        <Award size={18} />
        <h3>Benchmark Comparison</h3>
        <span className="benchmark-name">(vs SPY)</span>
      </div>

      {/* Summary Cards */}
      <div className="comparison-summary">
        <div className={`summary-card ${metrics.excessReturn >= 0 ? 'positive' : 'negative'}`}>
          <span className="summary-label">Excess Return</span>
          <span className="summary-value">{formatValue(metrics.excessReturn)}</span>
          <span className="summary-detail">
            {metrics.excessReturn >= 0 ? 'Outperformed' : 'Underperformed'} benchmark
          </span>
        </div>
        <div className={`summary-card ${metrics.alpha >= 0 ? 'positive' : 'negative'}`}>
          <span className="summary-label">
            Alpha (Annual) <InfoTooltip termKey="alpha" position="bottom" />
          </span>
          <span className="summary-value">{formatValue(metrics.alpha)}</span>
          <span className="summary-detail">
            {metrics.alpha >= 0 ? 'Value added' : 'Value lost'} vs market
          </span>
        </div>
        <div className="summary-card neutral">
          <span className="summary-label">
            Beta <InfoTooltip termKey="beta" position="bottom" />
          </span>
          <span className="summary-value">{formatRatio(metrics.beta)}</span>
          <span className="summary-detail">
            {metrics.beta > 1 ? 'Higher' : metrics.beta < 1 ? 'Lower' : 'Same'} volatility vs market
          </span>
        </div>
      </div>

      {/* Detailed Comparison Table */}
      <div className="comparison-table">
        <div className="table-header">
          <span>Metric</span>
          <span>Strategy</span>
          <span>SPY</span>
          <span>Winner</span>
        </div>

        <div className="table-row">
          <span className="metric-name">Total Return</span>
          <span className={strategy.totalReturn >= 0 ? 'positive' : 'negative'}>
            {formatValue(strategy.totalReturn)}
          </span>
          <span className={benchmark.totalReturn >= 0 ? 'positive' : 'negative'}>
            {formatValue(benchmark.totalReturn)}
          </span>
          <span className="winner-cell">{getWinnerIcon(winners.totalReturn)}</span>
        </div>

        <div className="table-row">
          <span className="metric-name">Sharpe Ratio</span>
          <span className={strategy.sharpeRatio >= 0 ? 'positive' : 'negative'}>
            {formatRatio(strategy.sharpeRatio)}
          </span>
          <span className={benchmark.sharpeRatio >= 0 ? 'positive' : 'negative'}>
            {formatRatio(benchmark.sharpeRatio)}
          </span>
          <span className="winner-cell">{getWinnerIcon(winners.sharpeRatio)}</span>
        </div>

        <div className="table-row">
          <span className="metric-name">Max Drawdown</span>
          <span className="negative">{formatValue(strategy.maxDrawdown)}</span>
          <span className="negative">{formatValue(benchmark.maxDrawdown)}</span>
          <span className="winner-cell">{getWinnerIcon(winners.maxDrawdown)}</span>
        </div>

        {strategy.sortinoRatio !== undefined && (
          <div className="table-row">
            <span className="metric-name">Sortino Ratio</span>
            <span className={strategy.sortinoRatio >= 0 ? 'positive' : 'negative'}>
              {formatRatio(strategy.sortinoRatio)}
            </span>
            <span className={benchmark.sortinoRatio >= 0 ? 'positive' : 'negative'}>
              {formatRatio(benchmark.sortinoRatio)}
            </span>
            <span className="winner-cell">
              {getWinnerIcon(
                strategy.sortinoRatio > benchmark.sortinoRatio ? 'strategy' : 'benchmark'
              )}
            </span>
          </div>
        )}
      </div>

      {/* Advanced Metrics */}
      <div className="advanced-metrics">
        <div className="metrics-header">
          <BarChart3 size={14} />
          <span>Risk-Adjusted Metrics</span>
        </div>
        <div className="metrics-grid">
          <div className="metric-item">
            <span className="metric-label">
              Correlation <InfoTooltip termKey="correlation" position="top" />
            </span>
            <span className="metric-value">{formatRatio(metrics.correlation)}</span>
          </div>
          <div className="metric-item">
            <span className="metric-label">
              R-Squared <InfoTooltip termKey="rSquared" position="top" />
            </span>
            <span className="metric-value">{metrics.rsquared}%</span>
          </div>
          <div className="metric-item">
            <span className="metric-label">
              Information Ratio <InfoTooltip termKey="informationRatio" position="top" />
            </span>
            <span
              className={`metric-value ${metrics.informationRatio >= 0 ? 'positive' : 'negative'}`}
            >
              {formatRatio(metrics.informationRatio)}
            </span>
          </div>
          <div className="metric-item">
            <span className="metric-label">
              Treynor Ratio <InfoTooltip termKey="treynorRatio" position="top" />
            </span>
            <span className={`metric-value ${metrics.treynorRatio >= 0 ? 'positive' : 'negative'}`}>
              {formatRatio(metrics.treynorRatio)}
            </span>
          </div>
        </div>
      </div>

      {/* Interpretation */}
      {interpretation && interpretation.length > 0 && (
        <div className="interpretation-panel">
          <div className="interpretation-header">
            <Info size={14} />
            <span>Analysis</span>
          </div>
          <ul className="interpretation-list">
            {interpretation.map((item, i) => (
              <li key={i} className={`interpretation-item ${item.type}`}>
                {item.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default BenchmarkComparison
