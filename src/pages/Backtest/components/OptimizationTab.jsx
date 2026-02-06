import { memo } from 'react'

/**
 * OptimizationTab - Parameter optimization results
 */
export const OptimizationTab = memo(function OptimizationTab({
  optimizationResults,
  optimizationObjective,
}) {
  return (
    <div className="optimization-tab">
      <div className="opt-summary">
        <div className="opt-stat">
          <span className="opt-stat-label">Combinations Tested</span>
          <span className="opt-stat-value">{optimizationResults.totalCombinations}</span>
        </div>
        <div className="opt-stat">
          <span className="opt-stat-label">Best {optimizationObjective}</span>
          <span className="opt-stat-value positive">
            {optimizationResults.best?.objectiveValue?.toFixed(2)}
          </span>
        </div>
        <div className="opt-stat">
          <span className="opt-stat-label">Time Elapsed</span>
          <span className="opt-stat-value">
            {((optimizationResults.elapsedMs ?? 0) / 1000).toFixed(1)}s
          </span>
        </div>
      </div>

      {optimizationResults.best && (
        <div className="opt-section">
          <h4>Best Parameters</h4>
          <div className="best-params">
            {Object.entries(optimizationResults.best.params || {}).map(([key, value]) => (
              <div key={key} className="param-chip">
                <span className="param-key">{key}</span>
                <span className="param-value">{value}</span>
              </div>
            ))}
          </div>
          {optimizationResults.best.metrics && (
            <div className="best-metrics">
              <span>Return: {optimizationResults.best.metrics.totalReturn?.toFixed(2)}%</span>
              <span>Sharpe: {optimizationResults.best.metrics.sharpeRatio}</span>
              <span>Drawdown: {optimizationResults.best.metrics.maxDrawdown?.toFixed(2)}%</span>
            </div>
          )}
        </div>
      )}

      <div className="opt-section">
        <h4>Top 10 Results</h4>
        <div className="opt-results-table">
          <div className="opt-header">
            <span>Rank</span>
            <span>Parameters</span>
            <span>{optimizationObjective}</span>
            <span>Return</span>
            <span>Sharpe</span>
          </div>
          {optimizationResults.results?.slice(0, 10).map((result, i) => (
            <div key={i} className={`opt-row ${i === 0 ? 'best' : ''}`}>
              <span className="opt-rank">#{i + 1}</span>
              <span className="opt-params">
                {Object.entries(result.params || {})
                  .map(([k, v]) => `${k}=${v}`)
                  .join(', ')}
              </span>
              <span className="opt-objective">{result.objectiveValue?.toFixed(2)}</span>
              <span className={result.metrics?.totalReturn >= 0 ? 'positive' : 'negative'}>
                {result.metrics?.totalReturn?.toFixed(2)}%
              </span>
              <span>{result.metrics?.sharpeRatio}</span>
            </div>
          ))}
        </div>
      </div>

      {optimizationResults.paretoFrontier?.length > 0 && (
        <div className="opt-section">
          <h4>Pareto Frontier ({optimizationResults.paretoFrontier.length} solutions)</h4>
          <p className="pareto-description">
            Non-dominated solutions that offer optimal trade-offs between return and risk.
          </p>
        </div>
      )}
    </div>
  )
})
