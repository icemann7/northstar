import { Suspense, lazy, memo, useMemo } from 'react'
import { Activity, Award, Info } from 'lucide-react'
import { formatCurrency } from '../../../utils/formatters'
import RollingMetricsChart from '../../../components/Backtest/RollingMetricsChart'
import InfoTooltip from '../../../components/AIGuide/InfoTooltip'
import DraggableWidgetGrid from '../../../components/common/DraggableWidgetGrid'
import TabErrorBoundary from '../../../components/common/TabErrorBoundary'
import ChartErrorFallback from '../../../components/common/ChartErrorFallback'

const CorrelationHeatmap = lazy(() => import('../../../components/Backtest/CorrelationHeatmap'))
const ResultsSummaryPanel = lazy(() => import('../../../components/Backtest/ResultsSummaryPanel'))

/**
 * AnalysisTab - Detailed analysis and statistics with reorderable widgets
 */
export const AnalysisTab = memo(function AnalysisTab({
  results,
  extendedMetrics,
  portfolioAnalysis,
  rollingMetrics,
  selectedRollingMetric,
  setSelectedRollingMetric,
  selectedSymbols,
}) {
  // Build widgets array for drag-to-reorder grid
  const widgets = useMemo(() => {
    const items = [
      {
        id: 'ai-summary',
        label: 'Strategy Assessment',
        content: (
          <TabErrorBoundary
            tabName="Strategy Assessment"
            fallback={<ChartErrorFallback name="Strategy Assessment" />}
          >
            <Suspense fallback={<div className="chart-loading">Loading summary...</div>}>
              <ResultsSummaryPanel results={results} extendedMetrics={extendedMetrics} />
            </Suspense>
          </TabErrorBoundary>
        ),
      },
      {
        id: 'win-loss',
        label: 'Win/Loss Breakdown',
        content: (
          <div className="analysis-grid-row">
            <div className="analysis-section">
              <h4>Win/Loss Breakdown</h4>
              <div className="win-loss-visual">
                <div
                  className="win-bar"
                  style={{ width: `${results.winRate}%` }}
                  title={`${results.winningTrades} winning trades (${results.winRate}% win rate)\nAvg Win: ${formatCurrency(results.avgWin)}`}
                >
                  <span>{results.winningTrades} wins</span>
                </div>
                <div
                  className="loss-bar"
                  style={{ width: `${100 - results.winRate}%` }}
                  title={`${results.losingTrades} losing trades (${(100 - results.winRate).toFixed(1)}% loss rate)\nAvg Loss: ${formatCurrency(results.avgLoss)}`}
                >
                  <span>{results.losingTrades} losses</span>
                </div>
              </div>
              <p className="win-loss-hint">Hover over bars for detailed statistics</p>
            </div>
          </div>
        ),
      },
      {
        id: 'trade-stats',
        label: 'Trade Statistics',
        content: (
          <div className="analysis-grid-row two-col">
            <div className="analysis-section">
              <h4>Trade Statistics</h4>
              <div className="stats-list">
                <div className="stat-row">
                  <span>Average Win</span>
                  <span className="positive">+{formatCurrency(results.avgWin)}</span>
                </div>
                <div className="stat-row">
                  <span>Average Loss</span>
                  <span className="negative">{formatCurrency(results.avgLoss)}</span>
                </div>
                <div className="stat-row">
                  <span>Largest Win</span>
                  <span className="positive">+{formatCurrency(results.largestWin)}</span>
                </div>
                <div className="stat-row">
                  <span>Largest Loss</span>
                  <span className="negative">{formatCurrency(results.largestLoss)}</span>
                </div>
                <div className="stat-row">
                  <span>Avg Holding Period</span>
                  <span>{results.avgHoldingDays} days</span>
                </div>
                {results.totalSlippageCosts > 0 && (
                  <div className="stat-row">
                    <span className="metric-label-with-help">
                      Total Slippage Costs{' '}
                      <InfoTooltip termKey="totalSlippageCosts" position="right" />
                    </span>
                    <span className="negative">-{formatCurrency(results.totalSlippageCosts)}</span>
                  </div>
                )}
                {results.consecutiveLosses && (
                  <div className="stat-row">
                    <span>Max Consecutive Losses</span>
                    <span className="negative">
                      {results.consecutiveLosses.maxConsecutiveLosses}
                    </span>
                  </div>
                )}
              </div>
            </div>
            <div className="analysis-section">
              <h4>Portfolio Summary</h4>
              <div className="stats-list">
                <div className="stat-row">
                  <span>Initial Capital</span>
                  <span>{formatCurrency(results.initialCapital)}</span>
                </div>
                <div className="stat-row">
                  <span>Final Value</span>
                  <span className="highlight">{formatCurrency(results.finalValue)}</span>
                </div>
                <div className="stat-row">
                  <span>Total Profit</span>
                  <span className={results.totalProfit >= 0 ? 'positive' : 'negative'}>
                    {results.totalProfit >= 0 ? '+' : ''}
                    {formatCurrency(results.totalProfit)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'risk-metrics',
        label: 'Risk Metrics',
        content: (
          <div className="analysis-section">
            <h4>Risk Metrics</h4>
            <div className="stats-list">
              <div className="stat-row">
                <span className="metric-label-with-help">
                  Sortino Ratio <InfoTooltip termKey="sortinoRatio" position="right" />
                </span>
                <span>{results.sortinoRatio || 'N/A'}</span>
              </div>
              <div className="stat-row">
                <span className="metric-label-with-help">
                  Calmar Ratio <InfoTooltip termKey="calmarRatio" position="right" />
                </span>
                <span>
                  {results.calmarRatio === Infinity
                    ? '\u221E (No Drawdown)'
                    : results.calmarRatio?.toFixed(2) || 'N/A'}
                </span>
              </div>
              <div className="stat-row">
                <span className="metric-label-with-help">
                  Value at Risk (95%) <InfoTooltip termKey="valueAtRisk" position="right" />
                </span>
                <span className="negative">
                  {results.valueAtRisk ? `${results.valueAtRisk.toFixed(2)}%` : 'N/A'}
                </span>
              </div>
              <div className="stat-row">
                <span className="metric-label-with-help">
                  CVaR / Expected Shortfall{' '}
                  <InfoTooltip termKey="conditionalVaR" position="right" />
                </span>
                <span className="negative">
                  {results.conditionalVaR ? `${results.conditionalVaR.toFixed(2)}%` : 'N/A'}
                </span>
              </div>
              <div className="stat-row">
                <span className="metric-label-with-help">
                  Ulcer Index <InfoTooltip termKey="ulcerIndex" position="right" />
                </span>
                <span>{results.ulcerIndex ? results.ulcerIndex.toFixed(2) : 'N/A'}</span>
              </div>
              <div className="stat-row">
                <span className="metric-label-with-help">
                  Recovery Factor <InfoTooltip termKey="recoveryFactor" position="right" />
                </span>
                <span>{results.recoveryFactor || 'N/A'}</span>
              </div>
              {results.drawdownDuration && (
                <div className="stat-row">
                  <span>Max Drawdown Duration</span>
                  <span>{results.drawdownDuration.maxDurationDays} days</span>
                </div>
              )}
            </div>
          </div>
        ),
      },
      {
        id: 'extended-metrics',
        label: 'Extended Metrics',
        visible: !!extendedMetrics,
        content: extendedMetrics ? (
          <div className="analysis-section extended-metrics">
            <h4>
              <Award size={14} /> Extended Metrics
            </h4>
            <div className="stats-list">
              <div className="stat-row">
                <span className="metric-label-with-help">
                  Omega Ratio <InfoTooltip termKey="omegaRatio" position="right" />
                </span>
                <span className={extendedMetrics.omegaRatio > 1 ? 'positive' : 'negative'}>
                  {extendedMetrics.omegaRatio?.toFixed(2) || 'N/A'}
                </span>
              </div>
              <div className="stat-row">
                <span className="metric-label-with-help">
                  Tail Ratio <InfoTooltip termKey="tailRatio" position="right" />
                </span>
                <span className={extendedMetrics.tailRatio > 1 ? 'positive' : 'negative'}>
                  {extendedMetrics.tailRatio?.toFixed(2) || 'N/A'}
                </span>
              </div>
              <div className="stat-row">
                <span className="metric-label-with-help">
                  Gain to Pain Ratio <InfoTooltip termKey="gainToPainRatio" position="right" />
                </span>
                <span>{extendedMetrics.gainToPainRatio?.toFixed(2) || 'N/A'}</span>
              </div>
              <div className="stat-row">
                <span className="metric-label-with-help">
                  Skewness <InfoTooltip termKey="skewness" position="right" />
                </span>
                <span className={extendedMetrics.skewness > 0 ? 'positive' : 'negative'}>
                  {extendedMetrics.skewness?.toFixed(2) || 'N/A'}
                </span>
              </div>
              <div className="stat-row">
                <span className="metric-label-with-help">
                  Kurtosis <InfoTooltip termKey="kurtosis" position="right" />
                </span>
                <span>{extendedMetrics.kurtosis?.toFixed(2) || 'N/A'}</span>
              </div>
              {extendedMetrics.streakAnalysis && (
                <>
                  <div className="stat-row">
                    <span>Max Win Streak</span>
                    <span className="positive">{extendedMetrics.streakAnalysis.maxWinStreak}</span>
                  </div>
                  <div className="stat-row">
                    <span>Max Loss Streak</span>
                    <span className="negative">{extendedMetrics.streakAnalysis.maxLossStreak}</span>
                  </div>
                </>
              )}
              {extendedMetrics.timeInMarket !== undefined && (
                <div className="stat-row">
                  <span className="metric-label-with-help">
                    Time in Market <InfoTooltip termKey="timeInMarket" position="right" />
                  </span>
                  <span>{extendedMetrics.timeInMarket.toFixed(1)}%</span>
                </div>
              )}
            </div>
          </div>
        ) : null,
      },
      {
        id: 'correlation',
        label: 'Correlation Heatmap',
        visible: !!(portfolioAnalysis?.correlationMatrix && selectedSymbols.length > 1),
        content: portfolioAnalysis?.correlationMatrix ? (
          <div className="correlation-section">
            <TabErrorBoundary
              tabName="Correlation Heatmap"
              fallback={<ChartErrorFallback name="Correlation Heatmap" />}
            >
              <Suspense fallback={<div className="chart-loading">Loading chart...</div>}>
                <CorrelationHeatmap
                  correlationMatrix={portfolioAnalysis.correlationMatrix}
                  symbols={selectedSymbols}
                  returnData={portfolioAnalysis.symbolReturns}
                  title="Asset Correlation Matrix"
                />
              </Suspense>
            </TabErrorBoundary>
          </div>
        ) : null,
      },
      {
        id: 'rolling-performance',
        label: 'Rolling Performance',
        visible: !!(rollingMetrics && Object.keys(rollingMetrics).length > 0),
        content: rollingMetrics ? (
          <div className="rolling-metrics-section">
            <h4>
              <Activity size={14} /> Rolling Performance
            </h4>
            {rollingMetrics.insufficientData ? (
              <div className="rolling-metrics-insufficient">
                <Info size={16} />
                <div className="insufficient-data-content">
                  <span className="insufficient-data-message">{rollingMetrics.message}</span>
                  {rollingMetrics.currentDays !== undefined && (
                    <span className="insufficient-data-details">
                      Current: {rollingMetrics.currentDays} days | Required:{' '}
                      {rollingMetrics.minDaysRequired} days
                    </span>
                  )}
                  <span className="insufficient-data-hint">
                    Try extending your backtest date range to enable rolling analysis.
                  </span>
                </div>
              </div>
            ) : (
              <>
                <p className="section-description">
                  Track how key metrics vary over time with 3-month, 6-month, and 1-year rolling
                  windows.
                </p>
                <TabErrorBoundary
                  tabName="Rolling Metrics"
                  fallback={<ChartErrorFallback name="Rolling Metrics" />}
                >
                  <RollingMetricsChart
                    rollingData={rollingMetrics}
                    selectedMetric={selectedRollingMetric}
                    onMetricChange={setSelectedRollingMetric}
                    height={280}
                  />
                </TabErrorBoundary>
              </>
            )}
          </div>
        ) : null,
      },
    ]

    return items
  }, [
    results,
    extendedMetrics,
    portfolioAnalysis,
    rollingMetrics,
    selectedRollingMetric,
    setSelectedRollingMetric,
    selectedSymbols,
  ])

  return (
    <div className="analysis-tab">
      <DraggableWidgetGrid widgets={widgets} storageKey="northstar-analysis-widget-order" />
    </div>
  )
})
