import { Suspense, lazy, memo } from 'react'
import TabErrorBoundary from '../../../components/common/TabErrorBoundary'
import ChartErrorFallback from '../../../components/common/ChartErrorFallback'
import { TrendingUp, Shield } from 'lucide-react'

const EfficientFrontierChart = lazy(
  () => import('../../../components/Backtest/EfficientFrontierChart')
)

/**
 * EfficientFrontierTab - Efficient frontier portfolio optimization
 */
export const EfficientFrontierTab = memo(function EfficientFrontierTab({
  efficientFrontier,
  selectedSymbols,
}) {
  return (
    <div className="efficient-frontier-tab">
      <TabErrorBoundary
        tabName="Efficient Frontier"
        fallback={<ChartErrorFallback name="Efficient Frontier" />}
      >
        <Suspense fallback={<div className="chart-loading">Loading chart...</div>}>
          <EfficientFrontierChart
            frontierData={efficientFrontier}
            assetNames={selectedSymbols}
            height={400}
          />
        </Suspense>
      </TabErrorBoundary>

      {/* Portfolio Recommendations */}
      {efficientFrontier?.tangencyPortfolio && (
        <div className="frontier-recommendations">
          <h4>Optimal Portfolio Allocations</h4>
          <div className="recommendation-grid">
            {/* Tangency Portfolio */}
            <div className="recommendation-card tangency">
              <div className="card-header">
                <span className="card-icon green">
                  <TrendingUp size={16} />
                </span>
                <span className="card-title">Maximum Sharpe</span>
              </div>
              <div className="card-metrics">
                <div className="metric">
                  <span className="label">Sharpe</span>
                  <span className="value">{efficientFrontier.tangencyPortfolio.sharpeRatio}</span>
                </div>
                <div className="metric">
                  <span className="label">Return</span>
                  <span className="value positive">
                    {efficientFrontier.tangencyPortfolio.return}%
                  </span>
                </div>
                <div className="metric">
                  <span className="label">Vol</span>
                  <span className="value">{efficientFrontier.tangencyPortfolio.volatility}%</span>
                </div>
              </div>
              <div className="card-weights">
                {efficientFrontier.tangencyPortfolio.weights.map(
                  (w, i) =>
                    w > 0.5 && (
                      <span key={i} className="weight-chip">
                        {selectedSymbols[i]}: {w.toFixed(1)}%
                      </span>
                    )
                )}
              </div>
            </div>

            {/* Minimum Variance Portfolio */}
            <div className="recommendation-card minvar">
              <div className="card-header">
                <span className="card-icon orange">
                  <Shield size={16} />
                </span>
                <span className="card-title">Minimum Risk</span>
              </div>
              <div className="card-metrics">
                <div className="metric">
                  <span className="label">Vol</span>
                  <span className="value">
                    {efficientFrontier.minimumVariancePortfolio.volatility}%
                  </span>
                </div>
                <div className="metric">
                  <span className="label">Return</span>
                  <span className="value positive">
                    {efficientFrontier.minimumVariancePortfolio.return}%
                  </span>
                </div>
              </div>
              <div className="card-weights">
                {efficientFrontier.minimumVariancePortfolio.weights.map(
                  (w, i) =>
                    w > 0.5 && (
                      <span key={i} className="weight-chip">
                        {selectedSymbols[i]}: {w.toFixed(1)}%
                      </span>
                    )
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Correlation Summary */}
      {efficientFrontier?.correlationSummary && (
        <div className="frontier-correlation">
          <h4>Diversification Metrics</h4>
          <div className="correlation-stats">
            <div className="corr-stat">
              <span className="label">Min Correlation</span>
              <span
                className={`value ${efficientFrontier.correlationSummary.minCorrelation < 0.3 ? 'positive' : ''}`}
              >
                {efficientFrontier.correlationSummary.minCorrelation}
              </span>
            </div>
            <div className="corr-stat">
              <span className="label">Max Correlation</span>
              <span
                className={`value ${efficientFrontier.correlationSummary.maxCorrelation > 0.8 ? 'negative' : ''}`}
              >
                {efficientFrontier.correlationSummary.maxCorrelation}
              </span>
            </div>
            <div className="corr-stat">
              <span className="label">Avg Correlation</span>
              <span className="value">{efficientFrontier.correlationSummary.avgCorrelation}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
})
