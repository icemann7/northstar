/**
 * BacktestResults Component
 *
 * Displays backtest results including metrics, charts, trades, and analysis.
 */

import { useState, useMemo, useEffect } from 'react'
import {
  TrendingUp,
  TrendingDown,
  Activity,
  AlertTriangle,
  Target,
  Zap,
  BarChart2,
  BarChart3,
  LineChart,
  List,
  PieChart,
  GitBranch,
  Shuffle,
  Sliders,
  Layers,
  Database,
  Info,
  X,
  Check,
  Award,
  Share2,
  ChevronUp,
  ChevronDown,
  Filter,
} from 'lucide-react'
import Card from '../../components/common/Card'
import { formatCurrency } from '../../utils/formatters'
import { BENCHMARKS } from '../../services/backtest/benchmark'
import { generateHistogram } from '../../services/backtest/monteCarlo'
import { REGIME_COLORS, formatRegimeName } from '../../services/backtest/regimeDetection'
import InteractiveEquityCurve from '../../components/Backtest/InteractiveEquityCurve'
import DrawdownChart from '../../components/Backtest/DrawdownChart'
import MonteCarloFanChart from '../../components/Backtest/MonteCarloFanChart'
import WalkForwardTimeline from '../../components/Backtest/WalkForwardTimeline'
import CorrelationHeatmap from '../../components/Backtest/CorrelationHeatmap'
import RollingMetricsChart from '../../components/Backtest/RollingMetricsChart'
import CandlestickChart from '../../components/Backtest/CandlestickChart'
import { ChartSyncProvider } from '../../components/Backtest/ChartSyncProvider'
import FactorAnalysisChart from '../../components/Backtest/FactorAnalysisChart'
import RiskParityChart from '../../components/Backtest/RiskParityChart'
import EfficientFrontierChart from '../../components/Backtest/EfficientFrontierChart'
import BlackLittermanChart from '../../components/Backtest/BlackLittermanChart'
// BlackLittermanConfig available for future use
// import BlackLittermanConfig from '../../components/Backtest/BlackLittermanConfig'
import { FlaskConical, Shield, Circle, Brain } from 'lucide-react'
import { STRATEGIES } from './constants'
import ShareStrategyModal from '../../components/Backtest/ShareStrategyModal'
import InfoTooltip from '../../components/AIGuide/InfoTooltip'

/**
 * Helper function to determine metric color class based on value thresholds
 * @param {string} metric - The metric name
 * @param {number} value - The metric value
 * @returns {string} - CSS class name (metric-good, metric-bad, metric-neutral, or '')
 */
function getMetricColorClass(metric, value) {
  if (value === null || value === undefined || isNaN(value)) return ''

  const thresholds = {
    sharpeRatio: { good: 1.5, neutral: 0.5, bad: 0 },
    winRate: { good: 55, neutral: 45, bad: 35 },
    profitFactor: { good: 1.5, neutral: 1.0, bad: 0.8 },
    maxDrawdown: { good: -10, neutral: -20, bad: -30 }, // Note: negative values, "less negative" is better
    sortinoRatio: { good: 2.0, neutral: 1.0, bad: 0 },
    calmarRatio: { good: 1.0, neutral: 0.5, bad: 0 },
    omegaRatio: { good: 1.5, neutral: 1.0, bad: 0.8 },
    tailRatio: { good: 1.2, neutral: 0.8, bad: 0.5 },
  }

  const t = thresholds[metric]
  if (!t) return ''

  // Special handling for maxDrawdown (negative values - closer to 0 is better)
  if (metric === 'maxDrawdown') {
    const absValue = Math.abs(value)
    if (absValue <= Math.abs(t.good)) return 'metric-good'
    if (absValue <= Math.abs(t.neutral)) return 'metric-neutral'
    if (absValue >= Math.abs(t.bad)) return 'metric-bad'
    return 'metric-neutral'
  }

  // Standard metrics (higher is better)
  if (value >= t.good) return 'metric-good'
  if (value >= t.neutral) return 'metric-neutral'
  if (value <= t.bad) return 'metric-bad'
  return ''
}

/**
 * BacktestResults - Main results display component
 */
export default function BacktestResults({ state, actions }) {
  const [showShareModal, setShowShareModal] = useState(false)

  const {
    results,
    rawResults,
    resultsTab,
    capital,
    slippagePercent,
    selectedSymbols,
    enableBenchmark,
    benchmark,
    benchmarkResults,
    validationResults,
    monteCarloResults,
    optimizationResults,
    optimizationObjective,
    extendedMetrics,
    regimeAnalysis,
    dataQuality,
    portfolioAnalysis,
    rollingMetrics,
    selectedRollingMetric,
    comparisonResults,
    showCandlestickChart,
    selectedPriceChartSymbol,
    inSampleRatio,
    factorAnalysis,
    riskParityAnalysis,
    efficientFrontier,
    blackLittermanAnalysis,
    blackLittermanViews: _blackLittermanViews,
    blackLittermanDelta: _blackLittermanDelta,
    blackLittermanTau: _blackLittermanTau,
    strategy,
    strategyCode,
  } = state

  const isPositive = results?.totalReturn >= 0

  // Get robustness grade for walk-forward (thresholds aligned with validation.js)
  const getRobustnessGrade = score => {
    if (score >= 90) return { grade: 'A', color: 'var(--accent-green)' }
    if (score >= 80) return { grade: 'B', color: 'var(--accent-primary)' }
    if (score >= 70) return { grade: 'C', color: 'var(--accent-yellow)' }
    if (score >= 60) return { grade: 'D', color: 'var(--accent-orange)' }
    return { grade: 'F', color: 'var(--accent-red)' }
  }

  if (!results) {
    return (
      <div className="backtest-results">
        <Card className="results-empty">
          <div className="empty-state-large">
            <div className="empty-icon">
              <FlaskConical size={80} />
            </div>
            <h2>Ready to Test Your Strategy</h2>
            <p>
              Select your symbols, choose a strategy, and run a backtest to see how it would have
              performed historically.
            </p>
            <div className="empty-tips">
              <div className="tip">
                <Info size={16} />
                <span>Start with a single symbol to understand the strategy</span>
              </div>
              <div className="tip">
                <Info size={16} />
                <span>Use longer date ranges for more reliable results</span>
              </div>
              <div className="tip">
                <Info size={16} />
                <span>Enable Monte Carlo to test strategy robustness</span>
              </div>
              <div className="tip">
                <Info size={16} />
                <span>Use parameter optimization to find the best settings</span>
              </div>
            </div>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="backtest-results">
      {/* Key Metrics Cards */}
      <MetricsRow
        results={results}
        isPositive={isPositive}
        onShare={() => setShowShareModal(true)}
      />

      {/* Share Strategy Modal */}
      <ShareStrategyModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        backtestResults={results}
        strategyConfig={{
          name: strategy ? STRATEGIES[strategy]?.name : 'Custom Strategy',
          code: strategyCode || '',
        }}
      />

      {/* Results Tabs */}
      <Card className="results-detail-card">
        <ResultsTabs
          resultsTab={resultsTab}
          setResultsTab={actions.setResultsTab}
          validationResults={validationResults}
          monteCarloResults={monteCarloResults}
          optimizationResults={optimizationResults}
          regimeAnalysis={regimeAnalysis}
          dataQuality={dataQuality}
          comparisonResults={comparisonResults}
          factorAnalysis={factorAnalysis}
          riskParityAnalysis={riskParityAnalysis}
          efficientFrontier={efficientFrontier}
          blackLittermanAnalysis={blackLittermanAnalysis}
        />

        <div className="results-tab-content">
          {resultsTab === 'performance' && (
            <PerformanceTab
              results={results}
              rawResults={rawResults}
              capital={capital}
              selectedSymbols={selectedSymbols}
              enableBenchmark={enableBenchmark}
              benchmark={benchmark}
              benchmarkResults={benchmarkResults}
              showCandlestickChart={showCandlestickChart}
              selectedPriceChartSymbol={selectedPriceChartSymbol}
              setShowCandlestickChart={actions.setShowCandlestickChart}
              setSelectedPriceChartSymbol={actions.setSelectedPriceChartSymbol}
            />
          )}

          {resultsTab === 'trades' && (
            <TradesTab results={results} slippagePercent={slippagePercent} />
          )}

          {resultsTab === 'analysis' && (
            <AnalysisTab
              results={results}
              extendedMetrics={extendedMetrics}
              portfolioAnalysis={portfolioAnalysis}
              rollingMetrics={rollingMetrics}
              selectedRollingMetric={selectedRollingMetric}
              setSelectedRollingMetric={actions.setSelectedRollingMetric}
              selectedSymbols={selectedSymbols}
            />
          )}

          {resultsTab === 'validation' && validationResults && (
            <ValidationTab
              validationResults={validationResults}
              inSampleRatio={inSampleRatio}
              getRobustnessGrade={getRobustnessGrade}
            />
          )}

          {resultsTab === 'montecarlo' && monteCarloResults && (
            <MonteCarloTab
              monteCarloResults={monteCarloResults}
              results={results}
              capital={capital}
            />
          )}

          {resultsTab === 'optimization' && optimizationResults && (
            <OptimizationTab
              optimizationResults={optimizationResults}
              optimizationObjective={optimizationObjective}
            />
          )}

          {resultsTab === 'regime' && regimeAnalysis && (
            <RegimeTab regimeAnalysis={regimeAnalysis} />
          )}

          {resultsTab === 'quality' && dataQuality && <DataQualityTab dataQuality={dataQuality} />}

          {resultsTab === 'comparison' && comparisonResults?.length >= 2 && (
            <ComparisonTab comparisonResults={comparisonResults} />
          )}

          {resultsTab === 'factors' && factorAnalysis && (
            <FactorsTab factorAnalysis={factorAnalysis} />
          )}

          {resultsTab === 'riskparity' && riskParityAnalysis && (
            <RiskParityTab
              riskParityAnalysis={riskParityAnalysis}
              selectedSymbols={selectedSymbols}
            />
          )}

          {resultsTab === 'frontier' && efficientFrontier && (
            <EfficientFrontierTab
              efficientFrontier={efficientFrontier}
              selectedSymbols={selectedSymbols}
            />
          )}

          {resultsTab === 'blacklitterman' && blackLittermanAnalysis && (
            <BlackLittermanTab
              blackLittermanAnalysis={blackLittermanAnalysis}
              selectedSymbols={selectedSymbols}
            />
          )}
        </div>
      </Card>
    </div>
  )
}

/**
 * MetricsRow - Key performance metrics display
 */
function MetricsRow({ results, isPositive, onShare }) {
  return (
    <div className="metrics-row backtest-summary-metrics">
      <div className={`metric-card primary ${isPositive ? 'positive' : 'negative'}`}>
        <div className="metric-icon">
          {isPositive ? <TrendingUp size={24} /> : <TrendingDown size={24} />}
        </div>
        <div className="metric-content">
          <span className="metric-value">
            {isPositive ? '+' : ''}
            {results.totalReturn}%
          </span>
          <span className="metric-label">
            Total Return <InfoTooltip termKey="totalReturn" position="bottom" />
          </span>
        </div>
      </div>

      <div
        className={`metric-card ${getMetricColorClass('sharpeRatio', parseFloat(results.sharpeRatio))}`}
      >
        <div className="metric-icon blue">
          <Activity size={24} />
        </div>
        <div className="metric-content">
          <span
            className={`metric-value ${getMetricColorClass('sharpeRatio', parseFloat(results.sharpeRatio))}`}
          >
            {results.sharpeRatio}
          </span>
          <span className="metric-label">
            Sharpe Ratio <InfoTooltip termKey="sharpeRatio" position="bottom" />
          </span>
        </div>
      </div>

      <div
        className={`metric-card ${getMetricColorClass('maxDrawdown', parseFloat(results.maxDrawdown))}`}
      >
        <div className="metric-icon orange">
          <AlertTriangle size={24} />
        </div>
        <div className="metric-content">
          <span
            className={`metric-value ${getMetricColorClass('maxDrawdown', parseFloat(results.maxDrawdown))}`}
          >
            {results.totalTrades === 0 ? 'N/A' : `${results.maxDrawdown}%`}
          </span>
          <span className="metric-label">
            Max Drawdown <InfoTooltip termKey="maxDrawdown" position="bottom" />
          </span>
        </div>
      </div>

      <div className={`metric-card ${getMetricColorClass('winRate', parseFloat(results.winRate))}`}>
        <div className="metric-icon green">
          <Target size={24} />
        </div>
        <div className="metric-content">
          <span
            className={`metric-value ${getMetricColorClass('winRate', parseFloat(results.winRate))}`}
          >
            {results.winRate}%
          </span>
          <span className="metric-label">
            Win Rate <InfoTooltip termKey="winRate" position="bottom" />
          </span>
        </div>
      </div>

      <div
        className={`metric-card ${getMetricColorClass('profitFactor', results.profitFactor === Infinity ? null : parseFloat(results.profitFactor))}`}
      >
        <div className="metric-icon purple">
          <Zap size={24} />
        </div>
        <div className="metric-content">
          <span
            className={`metric-value ${getMetricColorClass('profitFactor', results.profitFactor === Infinity ? null : parseFloat(results.profitFactor))}`}
          >
            {results.profitFactor === Infinity ? (
              <span className="profit-factor-na">
                N/A <InfoTooltip termKey="profitFactorNoLosses" position="bottom" />
              </span>
            ) : results.profitFactor === 0 ? (
              'N/A'
            ) : (
              results.profitFactor
            )}
          </span>
          <span className="metric-label">
            Profit Factor <InfoTooltip termKey="profitFactor" position="bottom" />
          </span>
        </div>
      </div>

      <div className="metric-card">
        <div className="metric-icon">
          <BarChart2 size={24} />
        </div>
        <div className="metric-content">
          <span className="metric-value">{results.totalTrades}</span>
          <span className="metric-label">Total Trades</span>
        </div>
      </div>

      {/* Share Button */}
      <button className="metric-card share-btn" onClick={onShare} title="Share to Community">
        <div className="metric-icon share">
          <Share2 size={24} />
        </div>
        <div className="metric-content">
          <span className="metric-label">Share Strategy</span>
        </div>
      </button>
    </div>
  )
}

/**
 * ResultsTabs - Tab navigation for results sections
 */
function ResultsTabs({
  resultsTab,
  setResultsTab,
  validationResults,
  monteCarloResults,
  optimizationResults,
  regimeAnalysis,
  dataQuality,
  comparisonResults,
  factorAnalysis,
  riskParityAnalysis,
  efficientFrontier,
  blackLittermanAnalysis,
}) {
  return (
    <div className="results-tabs">
      <button
        className={`results-tab ${resultsTab === 'performance' ? 'active' : ''}`}
        onClick={() => setResultsTab('performance')}
      >
        <LineChart size={14} />
        Performance
      </button>
      <button
        className={`results-tab ${resultsTab === 'trades' ? 'active' : ''}`}
        onClick={() => setResultsTab('trades')}
      >
        <List size={14} />
        Trades
      </button>
      <button
        className={`results-tab ${resultsTab === 'analysis' ? 'active' : ''}`}
        onClick={() => setResultsTab('analysis')}
      >
        <PieChart size={14} />
        Analysis
      </button>
      {validationResults && (
        <button
          className={`results-tab ${resultsTab === 'validation' ? 'active' : ''}`}
          onClick={() => setResultsTab('validation')}
        >
          <GitBranch size={14} />
          Validation
        </button>
      )}
      {monteCarloResults && (
        <button
          className={`results-tab ${resultsTab === 'montecarlo' ? 'active' : ''}`}
          onClick={() => setResultsTab('montecarlo')}
        >
          <Shuffle size={14} />
          Monte Carlo
        </button>
      )}
      {optimizationResults && (
        <button
          className={`results-tab ${resultsTab === 'optimization' ? 'active' : ''}`}
          onClick={() => setResultsTab('optimization')}
        >
          <Sliders size={14} />
          Optimization
        </button>
      )}
      {regimeAnalysis && (
        <button
          className={`results-tab ${resultsTab === 'regime' ? 'active' : ''}`}
          onClick={() => setResultsTab('regime')}
        >
          <Layers size={14} />
          Regimes
        </button>
      )}
      {dataQuality && (
        <button
          className={`results-tab ${resultsTab === 'quality' ? 'active' : ''}`}
          onClick={() => setResultsTab('quality')}
        >
          <Database size={14} />
          Data Quality
        </button>
      )}
      {comparisonResults?.length >= 2 && (
        <button
          className={`results-tab ${resultsTab === 'comparison' ? 'active' : ''}`}
          onClick={() => setResultsTab('comparison')}
        >
          <GitBranch size={14} />
          Compare
        </button>
      )}
      {factorAnalysis && (
        <button
          className={`results-tab ${resultsTab === 'factors' ? 'active' : ''}`}
          onClick={() => setResultsTab('factors')}
        >
          <BarChart3 size={14} />
          Factors
        </button>
      )}
      {riskParityAnalysis && (
        <button
          className={`results-tab ${resultsTab === 'riskparity' ? 'active' : ''}`}
          onClick={() => setResultsTab('riskparity')}
        >
          <Shield size={14} />
          Risk Parity
        </button>
      )}
      {efficientFrontier && (
        <button
          className={`results-tab ${resultsTab === 'frontier' ? 'active' : ''}`}
          onClick={() => setResultsTab('frontier')}
        >
          <Circle size={14} />
          Frontier
        </button>
      )}
      {blackLittermanAnalysis && (
        <button
          className={`results-tab ${resultsTab === 'blacklitterman' ? 'active' : ''}`}
          onClick={() => setResultsTab('blacklitterman')}
        >
          <Brain size={14} />
          Black-Litterman
        </button>
      )}
    </div>
  )
}

/**
 * PerformanceTab - Charts and performance visualization
 */
function PerformanceTab({
  results,
  rawResults,
  capital,
  selectedSymbols,
  enableBenchmark,
  benchmark,
  benchmarkResults,
  showCandlestickChart,
  selectedPriceChartSymbol,
  setShowCandlestickChart,
  setSelectedPriceChartSymbol,
}) {
  return (
    <div className="performance-tab">
      <ChartSyncProvider>
        {/* Candlestick Price Chart */}
        {showCandlestickChart && rawResults?.ohlcvData && (
          <div className="chart-section candlestick-section">
            <div className="chart-section-header">
              <h4>Price Action</h4>
              <div className="chart-controls-inline">
                {selectedSymbols.length > 1 && (
                  <select
                    value={selectedPriceChartSymbol || selectedSymbols[0]}
                    onChange={e => setSelectedPriceChartSymbol(e.target.value)}
                    className="symbol-select"
                  >
                    {selectedSymbols.map(sym => (
                      <option key={sym} value={sym}>
                        {sym}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  className="chart-toggle-btn"
                  onClick={() => setShowCandlestickChart(false)}
                  title="Hide price chart"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
            <CandlestickChart
              ohlcvData={rawResults.ohlcvData[selectedPriceChartSymbol || selectedSymbols[0]] || []}
              trades={(rawResults?.trades || []).filter(
                t => t.symbol === (selectedPriceChartSymbol || selectedSymbols[0])
              )}
              symbol={selectedPriceChartSymbol || selectedSymbols[0]}
              height={350}
              showVolume={true}
              showTradeMarkers={true}
            />
          </div>
        )}

        {/* Toggle to show candlestick chart if hidden */}
        {!showCandlestickChart && (
          <button className="show-chart-btn" onClick={() => setShowCandlestickChart(true)}>
            <BarChart2 size={14} />
            Show Price Chart
          </button>
        )}

        {/* Interactive Equity Curve */}
        <div className="chart-section">
          <InteractiveEquityCurve
            equityCurve={results.equityCurve}
            equityWithDates={results.equityWithDates}
            trades={rawResults?.trades || []}
            benchmarkEquity={benchmarkResults?.benchmarkEquity || null}
            initialCapital={parseFloat(capital) || 10000}
            showDrawdown={true}
            showTradeMarkers={true}
            showBenchmark={enableBenchmark && !!benchmarkResults}
            height={320}
          />
        </div>
      </ChartSyncProvider>

      {/* Drawdown Duration Chart */}
      <div className="chart-section">
        <h4>Drawdown Analysis</h4>
        <DrawdownChart
          equityWithDates={results.equityWithDates}
          initialCapital={parseFloat(capital) || 10000}
          height={200}
        />
      </div>

      {/* Benchmark Comparison Card */}
      {benchmarkResults?.comparison && (
        <div className="chart-section benchmark-comparison">
          <h4>vs {BENCHMARKS[benchmark]?.name}</h4>
          <p className="benchmark-context-text">
            {benchmarkResults.comparison.outperformedReturn
              ? `Your strategy beat ${BENCHMARKS[benchmark]?.name} by ${Math.abs(benchmarkResults.comparison.excessReturn).toFixed(2)}% - active management added value.`
              : `Buy-and-hold ${BENCHMARKS[benchmark]?.name} would have returned ${Math.abs(benchmarkResults.comparison.excessReturn).toFixed(2)}% more than your strategy.`}
          </p>
          <div className="comparison-metrics">
            <div
              className={`comparison-metric ${benchmarkResults.comparison.outperformedReturn ? 'positive' : 'negative'}`}
            >
              <span className="comparison-label">Excess Return</span>
              <span className="comparison-value">
                {benchmarkResults.comparison.excessReturn >= 0 ? '+' : ''}
                {benchmarkResults.comparison.excessReturn.toFixed(2)}%
              </span>
            </div>
            <div className="comparison-metric">
              <span className="comparison-label">
                Alpha <InfoTooltip termKey="alpha" position="top" />
              </span>
              <span className="comparison-value">{benchmarkResults.comparison.alpha}%</span>
            </div>
            <div className="comparison-metric">
              <span className="comparison-label">
                Beta <InfoTooltip termKey="beta" position="top" />
              </span>
              <span className="comparison-value">{benchmarkResults.comparison.beta}</span>
            </div>
            <div className="comparison-metric">
              <span className="comparison-label">
                Correlation <InfoTooltip termKey="correlation" position="top" />
              </span>
              <span className="comparison-value">{benchmarkResults.comparison.correlation}</span>
            </div>
            <div className="comparison-metric">
              <span className="comparison-label">
                Info Ratio <InfoTooltip termKey="informationRatio" position="top" />
              </span>
              <span className="comparison-value">
                {benchmarkResults.comparison.informationRatio}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Monthly Returns */}
      <div className="chart-section">
        <h4>Monthly Returns</h4>
        <div className="monthly-returns">
          {results.monthlyReturns.map((ret, i) => (
            <div key={i} className="monthly-bar-container">
              <div
                className={`monthly-bar ${ret >= 0 ? 'positive' : 'negative'}`}
                style={{ height: `${Math.abs(ret) * 8}px` }}
              />
              <span className="monthly-label">
                {['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][i]}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * TradesTab - Trade log display with sorting and filtering
 */
function TradesTab({ results, slippagePercent }) {
  // Sorting state
  const [sortConfig, setSortConfig] = useState({ key: 'date', direction: 'desc' })

  // Filter state
  const [filters, setFilters] = useState({
    symbol: 'all',
    outcome: 'all',
  })

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  // Get unique symbols for filter dropdown
  const uniqueSymbols = useMemo(() => {
    return [...new Set(results.trades.map(t => t.symbol))].sort()
  }, [results.trades])

  // Format exit reason for display
  const formatExitReason = trade => {
    if (trade.exitReason) return trade.exitReason.replace(/_/g, ' ').toUpperCase()
    if (trade.type === 'SELL') return 'SIGNAL EXIT'
    if (trade.type === 'BUY') return '—'
    return 'STRATEGY SIGNAL'
  }

  // Sort and filter trades
  const processedTrades = useMemo(() => {
    // First filter
    const filtered = results.trades.filter(trade => {
      if (filters.symbol !== 'all' && trade.symbol !== filters.symbol) return false
      if (filters.outcome === 'win' && trade.pnl < 0) return false
      if (filters.outcome === 'loss' && trade.pnl >= 0) return false
      return true
    })

    // Then sort
    return [...filtered].sort((a, b) => {
      const modifier = sortConfig.direction === 'asc' ? 1 : -1

      switch (sortConfig.key) {
        case 'pnl':
          return (a.pnl - b.pnl) * modifier
        case 'price':
          return (a.price - b.price) * modifier
        case 'shares':
          return (a.shares - b.shares) * modifier
        case 'date':
          return (new Date(a.date) - new Date(b.date)) * modifier
        case 'symbol':
        case 'type':
        default:
          return (
            String(a[sortConfig.key] || '').localeCompare(String(b[sortConfig.key] || '')) *
            modifier
          )
      }
    })
  }, [results.trades, sortConfig, filters])

  // Handle sort column click
  const handleSort = key => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }))
  }

  // Render sort indicator
  const SortIndicator = ({ columnKey }) => {
    if (sortConfig.key !== columnKey) return null
    return sortConfig.direction === 'asc' ? (
      <ChevronUp size={12} className="sort-icon" />
    ) : (
      <ChevronDown size={12} className="sort-icon" />
    )
  }

  // Pagination calculations
  const totalPages = Math.ceil(processedTrades.length / pageSize)
  const paginatedTrades = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize
    return processedTrades.slice(startIndex, startIndex + pageSize)
  }, [processedTrades, currentPage, pageSize])

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [filters, sortConfig])

  if (results.trades.length === 0) {
    return (
      <div className="trades-tab">
        <div className="no-trades-message">
          <Info size={24} />
          <h4>No Trades Generated</h4>
          <p>
            The strategy did not generate any trade signals during this period. This can happen when
            market conditions don&apos;t trigger the strategy&apos;s buy/sell rules.
          </p>
          <ul>
            <li>RSI Momentum: Only trades when RSI drops below 30 or rises above 70</li>
            <li>MA Crossover: Only trades when 50-day MA crosses the 200-day MA</li>
            <li>Try a longer date range or different symbols to see more signals</li>
          </ul>
        </div>
      </div>
    )
  }

  return (
    <div className="trades-tab">
      {/* Filters */}
      <div className="trades-filters">
        <div className="filter-group">
          <Filter size={14} />
          <select
            value={filters.symbol}
            onChange={e => setFilters(prev => ({ ...prev, symbol: e.target.value }))}
            className="filter-select"
          >
            <option value="all">All Symbols</option>
            {uniqueSymbols.map(s => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-group">
          <select
            value={filters.outcome}
            onChange={e => setFilters(prev => ({ ...prev, outcome: e.target.value }))}
            className="filter-select"
          >
            <option value="all">All Trades</option>
            <option value="win">Winners Only</option>
            <option value="loss">Losers Only</option>
          </select>
        </div>
        <span className="filter-count">
          Showing {processedTrades.length} of {results.trades.length} trades
        </span>
      </div>

      <div className="trades-table">
        <div className="trades-header">
          <span
            className="sortable-header"
            onClick={() => handleSort('symbol')}
            onKeyDown={e => e.key === 'Enter' && handleSort('symbol')}
            role="button"
            tabIndex={0}
          >
            Symbol <SortIndicator columnKey="symbol" />
          </span>
          <span
            className="sortable-header"
            onClick={() => handleSort('type')}
            onKeyDown={e => e.key === 'Enter' && handleSort('type')}
            role="button"
            tabIndex={0}
          >
            Type <SortIndicator columnKey="type" />
          </span>
          <span
            className="sortable-header"
            onClick={() => handleSort('date')}
            onKeyDown={e => e.key === 'Enter' && handleSort('date')}
            role="button"
            tabIndex={0}
          >
            Date <SortIndicator columnKey="date" />
          </span>
          <span
            className="sortable-header"
            onClick={() => handleSort('price')}
            onKeyDown={e => e.key === 'Enter' && handleSort('price')}
            role="button"
            tabIndex={0}
          >
            Price <SortIndicator columnKey="price" />
          </span>
          <span
            className="sortable-header"
            onClick={() => handleSort('shares')}
            onKeyDown={e => e.key === 'Enter' && handleSort('shares')}
            role="button"
            tabIndex={0}
          >
            Shares <SortIndicator columnKey="shares" />
          </span>
          <span
            className="sortable-header"
            onClick={() => handleSort('pnl')}
            onKeyDown={e => e.key === 'Enter' && handleSort('pnl')}
            role="button"
            tabIndex={0}
          >
            P&L <SortIndicator columnKey="pnl" />
          </span>
          <span>Exit Reason</span>
          {parseFloat(slippagePercent) > 0 && <span>Slippage</span>}
        </div>
        {paginatedTrades.map(trade => (
          <div key={trade.id} className="trades-row">
            <span className="trade-symbol">{trade.symbol}</span>
            <span className={`trade-type ${trade.type.toLowerCase()}`}>{trade.type}</span>
            <span className="trade-date">{trade.date}</span>
            <span className="trade-price">{formatCurrency(trade.price)}</span>
            <span className="trade-shares">{trade.shares}</span>
            <span className={`trade-pnl ${trade.pnl >= 0 ? 'positive' : 'negative'}`}>
              {trade.pnl >= 0 ? '+' : ''}
              {formatCurrency(trade.pnl)}
              <small>
                ({trade.pnlPercent >= 0 ? '+' : ''}
                {Number(trade.pnlPercent).toFixed(2)}%)
              </small>
            </span>
            <span className={`trade-exit-reason ${trade.exitReason || 'signal'}`}>
              {formatExitReason(trade)}
            </span>
            {parseFloat(slippagePercent) > 0 && (
              <span className="trade-slippage negative">
                -{formatCurrency(Math.abs(trade.slippage || 0))}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Pagination Controls */}
      {processedTrades.length > pageSize && (
        <div className="trades-pagination">
          <button
            className="btn btn-sm"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(p => p - 1)}
          >
            Previous
          </button>
          <span className="pagination-info">
            Page {currentPage} of {totalPages}
          </span>
          <button
            className="btn btn-sm"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage(p => p + 1)}
          >
            Next
          </button>
          <select
            className="pagination-size"
            value={pageSize}
            onChange={e => {
              setPageSize(Number(e.target.value))
              setCurrentPage(1)
            }}
          >
            <option value={10}>10 per page</option>
            <option value={25}>25 per page</option>
            <option value={50}>50 per page</option>
            <option value={100}>100 per page</option>
          </select>
        </div>
      )}
    </div>
  )
}

/**
 * AnalysisTab - Detailed analysis and statistics
 */
function AnalysisTab({
  results,
  extendedMetrics,
  portfolioAnalysis,
  rollingMetrics,
  selectedRollingMetric,
  setSelectedRollingMetric,
  selectedSymbols,
}) {
  return (
    <div className="analysis-tab">
      <div className="analysis-grid">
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
            {results.consecutiveLosses && (
              <div className="stat-row">
                <span>Max Consecutive Losses</span>
                <span className="negative">{results.consecutiveLosses.maxConsecutiveLosses}</span>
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

        {/* Advanced Risk Metrics */}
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
              <span>{results.calmarRatio || 'N/A'}</span>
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
                CVaR / Expected Shortfall <InfoTooltip termKey="conditionalVaR" position="right" />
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

        {/* Extended Institutional Metrics */}
        {extendedMetrics && (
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
                  <span>{(extendedMetrics.timeInMarket * 100).toFixed(1)}%</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Portfolio Correlation Heatmap */}
      {portfolioAnalysis?.correlationMatrix && selectedSymbols.length > 1 && (
        <div className="correlation-section">
          <CorrelationHeatmap
            correlationMatrix={portfolioAnalysis.correlationMatrix}
            symbols={selectedSymbols}
            title="Asset Correlation Matrix"
          />
        </div>
      )}

      {/* Rolling Performance Metrics */}
      {rollingMetrics && Object.keys(rollingMetrics).length > 0 && (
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
              <RollingMetricsChart
                rollingData={rollingMetrics}
                selectedMetric={selectedRollingMetric}
                onMetricChange={setSelectedRollingMetric}
                height={280}
              />
            </>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * ValidationTab - Walk-forward validation results
 */
function ValidationTab({ validationResults, inSampleRatio, getRobustnessGrade }) {
  // Use robustness object from validation service if available, otherwise calculate
  const robustnessScore =
    validationResults.robustness?.score ?? validationResults.robustnessScore ?? 0
  const robustnessGrade =
    validationResults.robustness?.grade ?? getRobustnessGrade(robustnessScore).grade
  const gradeInfo = getRobustnessGrade(robustnessScore)

  return (
    <div className="validation-tab">
      {/* Visual Timeline */}
      <div className="validation-timeline-section">
        <WalkForwardTimeline
          validationResults={
            validationResults.robustness
              ? validationResults
              : {
                  inSample: validationResults.inSample,
                  outOfSample: validationResults.outOfSample,
                  robustness: {
                    score: robustnessScore,
                    grade: robustnessGrade,
                    returnDegradation:
                      validationResults.inSample?.metrics?.totalReturn &&
                      validationResults.outOfSample?.metrics?.totalReturn
                        ? ((validationResults.inSample.metrics.totalReturn -
                            validationResults.outOfSample.metrics.totalReturn) /
                            Math.abs(validationResults.inSample.metrics.totalReturn || 1)) *
                          100
                        : 0,
                    sharpeDegradation:
                      validationResults.inSample?.metrics?.sharpeRatio &&
                      validationResults.outOfSample?.metrics?.sharpeRatio
                        ? ((validationResults.inSample.metrics.sharpeRatio -
                            validationResults.outOfSample.metrics.sharpeRatio) /
                            Math.abs(validationResults.inSample.metrics.sharpeRatio || 1)) *
                          100
                        : 0,
                    comparison: {
                      inSampleReturn: validationResults.inSample?.metrics?.totalReturn,
                      outOfSampleReturn: validationResults.outOfSample?.metrics?.totalReturn,
                      inSampleSharpe: validationResults.inSample?.metrics?.sharpeRatio,
                      outOfSampleSharpe: validationResults.outOfSample?.metrics?.sharpeRatio,
                    },
                  },
                }
          }
          height={140}
        />
      </div>

      <div className="validation-header">
        <div className="robustness-score">
          <div
            className="score-circle"
            style={{
              borderColor: gradeInfo.color,
            }}
          >
            <span className="score-grade">{robustnessGrade}</span>
            <span className="score-value">{Math.round(robustnessScore)}</span>
          </div>
          <div className="score-label">Robustness Score</div>
        </div>

        {validationResults.warnings?.length > 0 && (
          <div className="validation-warnings">
            {validationResults.warnings.map((warning, i) => (
              <div key={i} className={`warning-card ${warning.level || ''}`}>
                <AlertTriangle size={16} />
                <span>{typeof warning === 'string' ? warning : warning.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="validation-comparison">
        <h4>In-Sample vs Out-of-Sample</h4>
        <div className="comparison-table">
          <div className="comparison-header">
            <span>Metric</span>
            <span>In-Sample ({Math.round(inSampleRatio * 100)}%)</span>
            <span>Out-of-Sample ({Math.round((1 - inSampleRatio) * 100)}%)</span>
            <span>Degradation</span>
          </div>
          {validationResults.inSample && validationResults.outOfSample && (
            <>
              <div className="comparison-row">
                <span>Total Return</span>
                <span>{validationResults.inSample.metrics?.totalReturn?.toFixed(2)}%</span>
                <span>{validationResults.outOfSample.metrics?.totalReturn?.toFixed(2)}%</span>
                <span
                  className={
                    validationResults.outOfSample.metrics?.totalReturn <
                    validationResults.inSample.metrics?.totalReturn
                      ? 'negative'
                      : 'positive'
                  }
                >
                  {(
                    ((validationResults.outOfSample.metrics?.totalReturn -
                      validationResults.inSample.metrics?.totalReturn) /
                      Math.abs(validationResults.inSample.metrics?.totalReturn || 1)) *
                    100
                  ).toFixed(0)}
                  %
                </span>
              </div>
              <div className="comparison-row">
                <span>Sharpe Ratio</span>
                <span>{validationResults.inSample.metrics?.sharpeRatio}</span>
                <span>{validationResults.outOfSample.metrics?.sharpeRatio}</span>
                <span
                  className={
                    validationResults.outOfSample.metrics?.sharpeRatio <
                    validationResults.inSample.metrics?.sharpeRatio
                      ? 'negative'
                      : 'positive'
                  }
                >
                  {(
                    ((validationResults.outOfSample.metrics?.sharpeRatio -
                      validationResults.inSample.metrics?.sharpeRatio) /
                      Math.abs(validationResults.inSample.metrics?.sharpeRatio || 1)) *
                    100
                  ).toFixed(0)}
                  %
                </span>
              </div>
              <div className="comparison-row">
                <span>Win Rate</span>
                <span>{validationResults.inSample.metrics?.winRate}%</span>
                <span>{validationResults.outOfSample.metrics?.winRate}%</span>
                <span
                  className={
                    validationResults.outOfSample.metrics?.winRate <
                    validationResults.inSample.metrics?.winRate
                      ? 'negative'
                      : 'positive'
                  }
                >
                  {(
                    validationResults.outOfSample.metrics?.winRate -
                    validationResults.inSample.metrics?.winRate
                  ).toFixed(1)}
                  pp
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * MonteCarloTab - Monte Carlo simulation results
 */
function MonteCarloTab({ monteCarloResults, results, capital }) {
  // Check for low trade count warning
  const tradeCount = results?.totalTrades || 0
  const showLowTradeWarning = tradeCount > 0 && tradeCount < 30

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
        <MonteCarloFanChart
          monteCarloResults={monteCarloResults}
          originalEquityCurve={results?.equityCurve}
          initialCapital={parseFloat(capital) || 10000}
          height={280}
        />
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
          <span className="mc-stat-value">{(monteCarloResults.elapsedMs / 1000).toFixed(1)}s</span>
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
          {monteCarloResults.simulations &&
            (() => {
              const histogram = generateHistogram(
                monteCarloResults.simulations.map(s => s.totalReturn),
                20
              )
              const maxCount = Math.max(...histogram.map(h => h.count))
              return histogram.map((bin, i) => (
                <div key={i} className="histogram-bar-container">
                  <div
                    className={`histogram-bar ${bin.binMid >= 0 ? 'positive' : 'negative'}`}
                    style={{ height: `${(bin.count / maxCount) * 100}%` }}
                    title={`${bin.binStart.toFixed(1)}% to ${bin.binEnd.toFixed(1)}%: ${bin.count} simulations`}
                  />
                </div>
              ))
            })()}
        </div>
        <div className="histogram-labels">
          <span>{monteCarloResults.statistics?.totalReturn?.min?.toFixed(0)}%</span>
          <span>Return Distribution</span>
          <span>{monteCarloResults.statistics?.totalReturn?.max?.toFixed(0)}%</span>
        </div>
      </div>
    </div>
  )
}

/**
 * OptimizationTab - Parameter optimization results
 */
function OptimizationTab({ optimizationResults, optimizationObjective }) {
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
            {(optimizationResults.elapsedMs / 1000).toFixed(1)}s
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
}

/**
 * RegimeTab - Market regime analysis
 */
function RegimeTab({ regimeAnalysis }) {
  return (
    <div className="regime-tab">
      <div className="regime-summary">
        <div className="regime-stat-card">
          <span className="regime-stat-label">Best Regime</span>
          <span className="regime-stat-value positive">
            {formatRegimeName(regimeAnalysis.bestRegime)}
          </span>
          <span className="regime-stat-sub">
            {regimeAnalysis.bestRegimeReturn >= 0 ? '+' : ''}
            {regimeAnalysis.bestRegimeReturn}% avg return
          </span>
        </div>
        <div className="regime-stat-card">
          <span className="regime-stat-label">Worst Regime</span>
          <span className="regime-stat-value negative">
            {formatRegimeName(regimeAnalysis.worstRegime)}
          </span>
          <span className="regime-stat-sub">
            {regimeAnalysis.worstRegimeReturn >= 0 ? '+' : ''}
            {regimeAnalysis.worstRegimeReturn}% avg return
          </span>
        </div>
        <div className="regime-stat-card">
          <span className="regime-stat-label">Market Correlation</span>
          <span
            className={`regime-stat-value ${Math.abs(regimeAnalysis.marketCorrelation) > 0.5 ? 'warning' : ''}`}
          >
            {regimeAnalysis.marketCorrelation}
          </span>
          <span className="regime-stat-sub">
            {Math.abs(regimeAnalysis.marketCorrelation) < 0.3
              ? 'Market Neutral'
              : regimeAnalysis.marketCorrelation > 0
                ? 'Directional Long'
                : 'Directional Short'}
          </span>
        </div>
      </div>

      {regimeAnalysis.statistics && (
        <div className="regime-section">
          <h4>Market Regime Distribution</h4>
          <div className="regime-distribution">
            <div className="regime-bar-chart">
              <div
                className="regime-bar bull"
                style={{ width: `${regimeAnalysis.statistics.bullPercentage}%` }}
                title={`Bull: ${regimeAnalysis.statistics.bullPercentage}%`}
              >
                <span>{regimeAnalysis.statistics.bullPercentage}%</span>
              </div>
              <div
                className="regime-bar bear"
                style={{ width: `${regimeAnalysis.statistics.bearPercentage}%` }}
                title={`Bear: ${regimeAnalysis.statistics.bearPercentage}%`}
              >
                <span>{regimeAnalysis.statistics.bearPercentage}%</span>
              </div>
              <div
                className="regime-bar sideways"
                style={{ width: `${regimeAnalysis.statistics.sidewaysPercentage}%` }}
                title={`Sideways: ${regimeAnalysis.statistics.sidewaysPercentage}%`}
              >
                <span>{regimeAnalysis.statistics.sidewaysPercentage}%</span>
              </div>
            </div>
            <div className="regime-legend">
              <span className="legend-item">
                <span className="dot bull"></span> Bull
              </span>
              <span className="legend-item">
                <span className="dot bear"></span> Bear
              </span>
              <span className="legend-item">
                <span className="dot sideways"></span> Sideways
              </span>
            </div>
          </div>
        </div>
      )}

      {regimeAnalysis.performance && Object.keys(regimeAnalysis.performance).length > 0 && (
        <div className="regime-section">
          <h4>Performance by Regime</h4>
          <div className="regime-performance-grid">
            {Object.entries(regimeAnalysis.performance).map(([regime, metrics]) => (
              <div key={regime} className="regime-performance-card">
                <h5 style={{ color: REGIME_COLORS[regime] }}>{formatRegimeName(regime)}</h5>
                <div className="regime-metrics">
                  <div className="regime-metric">
                    <span className="label">Trades</span>
                    <span className="value">{metrics.tradeCount}</span>
                  </div>
                  <div className="regime-metric">
                    <span className="label">Win Rate</span>
                    <span className="value">{metrics.winRate}%</span>
                  </div>
                  <div className="regime-metric">
                    <span className="label">Avg Return</span>
                    <span className={`value ${metrics.avgReturn >= 0 ? 'positive' : 'negative'}`}>
                      {metrics.avgReturn >= 0 ? '+' : ''}
                      {metrics.avgReturn}%
                    </span>
                  </div>
                  <div className="regime-metric">
                    <span className="label">Profit Factor</span>
                    <span className="value">
                      {metrics.profitFactor === Infinity ? '∞' : metrics.profitFactor}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * DataQualityTab - Data quality analysis
 */
function DataQualityTab({ dataQuality }) {
  return (
    <div className="quality-tab">
      <div className="quality-header">
        <div className="quality-score-circle" style={{ borderColor: dataQuality.grade?.color }}>
          <span className="quality-grade">{dataQuality.grade?.grade}</span>
          <span className="quality-score">{dataQuality.score}</span>
        </div>
        <div className="quality-label">
          <h4>Data Quality Score</h4>
          <span style={{ color: dataQuality.grade?.color }}>{dataQuality.grade?.label}</span>
        </div>
      </div>

      <div className="quality-stats">
        <div className="quality-stat">
          <span className="label">Resolution</span>
          <span className="value">{dataQuality.resolution}</span>
        </div>
        <div className="quality-stat">
          <span className="label">Data Points</span>
          <span className="value">{dataQuality.dataPoints}</span>
        </div>
        <div className="quality-stat">
          <span className="label">Coverage</span>
          <span className="value">{(dataQuality.dateRangeCoverage * 100).toFixed(0)}%</span>
        </div>
        <div className="quality-stat">
          <span className="label">Survivorship Risk</span>
          <span
            className={`value ${dataQuality.survivorshipBiasRisk === 'high' ? 'negative' : dataQuality.survivorshipBiasRisk === 'medium' ? 'warning' : 'positive'}`}
          >
            {dataQuality.survivorshipBiasRisk}
          </span>
        </div>
      </div>

      {dataQuality.warnings?.length > 0 && (
        <div className="quality-warnings">
          <h4>Data Warnings</h4>
          {dataQuality.warnings.map((warning, i) => (
            <div key={i} className={`quality-warning ${warning.level}`}>
              <AlertTriangle size={14} />
              <span>{warning.message}</span>
            </div>
          ))}
        </div>
      )}

      {dataQuality.gapsDetected?.length > 0 && (
        <div className="quality-section">
          <h4>Data Gaps ({dataQuality.gapsDetected.length})</h4>
          <div className="gaps-list">
            {dataQuality.gapsDetected.slice(0, 5).map((gap, i) => (
              <div key={i} className="gap-item">
                <span>
                  {gap.startDate} - {gap.endDate}
                </span>
                <span className="gap-days">{gap.days} days</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {dataQuality.priceAnomaliesCount > 0 && (
        <div className="quality-section">
          <h4>Price Anomalies ({dataQuality.priceAnomaliesCount})</h4>
          <div className="anomalies-list">
            {dataQuality.priceAnomalies.slice(0, 5).map((anomaly, i) => (
              <div key={i} className={`anomaly-item ${anomaly.severity}`}>
                <span className="anomaly-date">{anomaly.date?.split('T')[0]}</span>
                <span className="anomaly-message">{anomaly.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="quality-adjustments">
        <div className={`adjustment-item ${dataQuality.adjustedForSplits ? 'ok' : 'warning'}`}>
          {dataQuality.adjustedForSplits ? <Check size={14} /> : <AlertTriangle size={14} />}
          <span>Split Adjusted</span>
        </div>
        <div className={`adjustment-item ${dataQuality.adjustedForDividends ? 'ok' : 'warning'}`}>
          {dataQuality.adjustedForDividends ? <Check size={14} /> : <AlertTriangle size={14} />}
          <span>Dividend Adjusted</span>
        </div>
      </div>
    </div>
  )
}

/**
 * ComparisonTab - Strategy comparison results
 */
function ComparisonTab({ comparisonResults }) {
  return (
    <div className="comparison-tab">
      {/* Comparison Metrics Table */}
      <div className="comparison-table-section">
        <h4>Strategy Performance Comparison</h4>
        <div className="comparison-table-wrapper">
          <table className="comparison-table">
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
                    className={res.metrics.calmarRatio >= 1 ? 'positive' : ''}
                  >
                    {res.metrics.calmarRatio?.toFixed(2) || 'N/A'}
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
          <svg viewBox="0 0 600 300" className="comparison-equity-svg">
            {/* Grid lines */}
            <g className="grid-lines">
              {[0, 1, 2, 3, 4].map(i => (
                <line
                  key={i}
                  x1="50"
                  y1={50 + i * 50}
                  x2="580"
                  y2={50 + i * 50}
                  stroke="var(--border-subtle)"
                  strokeDasharray="2,4"
                />
              ))}
            </g>

            {/* Equity curves for each strategy */}
            {comparisonResults.map((res, idx) => {
              if (!res.equityWithDates || res.equityWithDates.length < 2) return null
              const colors = [
                'var(--accent-primary)',
                'var(--accent-success)',
                'var(--accent-purple)',
              ]
              const values = res.equityWithDates.map(e => e.value)
              const minVal = Math.min(
                ...comparisonResults.flatMap(r => r.equityWithDates?.map(e => e.value) || [])
              )
              const maxVal = Math.max(
                ...comparisonResults.flatMap(r => r.equityWithDates?.map(e => e.value) || [])
              )
              const range = maxVal - minVal || 1

              const points = values
                .map((val, i) => {
                  const x = 50 + (i / (values.length - 1)) * 530
                  const y = 250 - ((val - minVal) / range) * 200
                  return `${x},${y}`
                })
                .join(' ')

              return (
                <polyline
                  key={res.strategyId}
                  points={points}
                  fill="none"
                  stroke={colors[idx]}
                  strokeWidth="2"
                  opacity="0.8"
                />
              )
            })}

            {/* Legend */}
            {comparisonResults.map((res, idx) => {
              const colors = [
                'var(--accent-primary)',
                'var(--accent-success)',
                'var(--accent-purple)',
              ]
              return (
                <g key={res.strategyId}>
                  <rect
                    x={60 + idx * 150}
                    y="10"
                    width="12"
                    height="12"
                    fill={colors[idx]}
                    rx="2"
                  />
                  <text x={76 + idx * 150} y="20" fill="var(--text-secondary)" fontSize="11">
                    {res.strategyName}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
      </div>

      {/* Best Strategy Summary */}
      <div className="comparison-summary">
        {(() => {
          const best = comparisonResults.reduce((a, b) =>
            a.metrics.sharpeRatio > b.metrics.sharpeRatio ? a : b
          )
          return (
            <div className="best-strategy-card">
              <Award size={24} />
              <div>
                <strong>Best Risk-Adjusted: {best.strategyName}</strong>
                <span>
                  Sharpe Ratio: {best.metrics.sharpeRatio.toFixed(2)} | Return:{' '}
                  {best.metrics.totalReturn.toFixed(2)}%
                </span>
              </div>
            </div>
          )
        })()}
      </div>
    </div>
  )
}

/**
 * FactorsTab - Fama-French factor analysis results
 */
function FactorsTab({ factorAnalysis }) {
  return (
    <div className="factors-tab">
      <FactorAnalysisChart factorAnalysis={factorAnalysis} />
    </div>
  )
}

/**
 * RiskParityTab - Risk parity allocation analysis
 */
function RiskParityTab({ riskParityAnalysis, selectedSymbols }) {
  return (
    <div className="risk-parity-tab">
      <RiskParityChart riskParityAnalysis={riskParityAnalysis} assetNames={selectedSymbols} />
    </div>
  )
}

/**
 * EfficientFrontierTab - Efficient frontier portfolio optimization
 */
function EfficientFrontierTab({ efficientFrontier, selectedSymbols }) {
  return (
    <div className="efficient-frontier-tab">
      <EfficientFrontierChart
        frontierData={efficientFrontier}
        assetNames={selectedSymbols}
        height={400}
      />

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
}

/**
 * BlackLittermanTab - Black-Litterman portfolio optimization
 */
function BlackLittermanTab({ blackLittermanAnalysis, selectedSymbols }) {
  return (
    <div className="black-litterman-tab">
      <BlackLittermanChart
        blackLittermanData={blackLittermanAnalysis}
        assetNames={selectedSymbols}
        height={450}
      />
    </div>
  )
}
