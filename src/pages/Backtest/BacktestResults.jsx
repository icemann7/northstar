/**
 * BacktestResults Component
 *
 * Thin coordinator that imports and composes tab components.
 * Each tab is extracted to its own file in ./components/.
 */

import { useState, useMemo } from 'react'
import { FlaskConical, Info } from 'lucide-react'
import Card from '../../components/common/Card'
import TabErrorBoundary from '../../components/common/TabErrorBoundary'
import { STRATEGIES, getStrategyParameters } from './constants'
import ShareStrategyModal from '../../components/Backtest/ShareStrategyModal'
import { validateBacktestResults } from '../../services/backtest/validation'

// Import all components from barrel
import {
  DataQualityPanel,
  ValidationWarnings,
  StrategyInspector,
  SignalDebugger,
  MonteCarloResultsPanel,
  WalkForwardResultsPanel,
  OptimizationHeatmap,
  MetricsRow,
  ResultsTabs,
  PerformanceTab,
  TradesTab,
  AnalysisTab,
  RegimeTab,
  DataQualityTab,
  ComparisonTab,
  FactorsTab,
  RiskParityTab,
  EfficientFrontierTab,
  BlackLittermanTab,
} from './components'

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
    inSampleRatio: _inSampleRatio,
    factorAnalysis,
    riskParityAnalysis,
    efficientFrontier,
    blackLittermanAnalysis,
    strategy,
    strategyCode,
  } = state

  const isPositive = results?.totalReturn >= 0

  // Compute strategy params from strategy ID (not stored in state)
  const strategyParams = useMemo(() => {
    if (!strategy || strategy.startsWith('custom_')) return {}
    return getStrategyParameters(strategy) || {}
  }, [strategy])

  // Calculate validation result for results sanity checks
  const validationResult = useMemo(() => {
    if (!results) return null
    const startDate = rawResults?.startDate
    const endDate = rawResults?.endDate
    const yearsInTest =
      startDate && endDate
        ? (new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24 * 365)
        : 1
    return validateBacktestResults(results, { strategyId: strategy, yearsInTest })
  }, [results, rawResults, strategy])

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
      {/* Data Quality & Validation Panels - Above Metrics */}
      {dataQuality && <DataQualityPanel dataQuality={dataQuality} />}
      {validationResult && (validationResult.hasWarnings || !validationResult.isValid) && (
        <ValidationWarnings validation={validationResult} />
      )}

      {/* Strategy Transparency Section - Default expanded for visibility */}
      {strategy && (
        <StrategyInspector strategyId={strategy} strategyParams={strategyParams} expanded={true} />
      )}

      {/* Signal Debugger - Shows why trades were/weren't triggered */}
      {results?.signalLog && results.signalLog.length > 0 && (
        <SignalDebugger
          signalLog={results.signalLog}
          strategyId={strategy}
          strategyParams={strategyParams}
        />
      )}

      {/* Key Metrics Cards */}
      <MetricsRow
        results={results}
        isPositive={isPositive}
        onShare={() => setShowShareModal(true)}
        rawResults={rawResults}
        benchmarkResults={benchmarkResults}
        validationResults={validationResults}
        monteCarloResults={monteCarloResults}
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
            <TabErrorBoundary tabName="Performance" key="performance">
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
            </TabErrorBoundary>
          )}

          {resultsTab === 'trades' && (
            <TabErrorBoundary tabName="Trades" key="trades">
              <TradesTab results={results} slippagePercent={slippagePercent} />
            </TabErrorBoundary>
          )}

          {resultsTab === 'analysis' && (
            <TabErrorBoundary tabName="Analysis" key="analysis">
              <AnalysisTab
                results={results}
                extendedMetrics={extendedMetrics}
                portfolioAnalysis={portfolioAnalysis}
                rollingMetrics={rollingMetrics}
                selectedRollingMetric={selectedRollingMetric}
                setSelectedRollingMetric={actions.setSelectedRollingMetric}
                selectedSymbols={selectedSymbols}
              />
            </TabErrorBoundary>
          )}

          {resultsTab === 'validation' && validationResults && (
            <TabErrorBoundary tabName="Walk-Forward Validation" key="validation">
              <WalkForwardResultsPanel walkForwardResults={validationResults} />
            </TabErrorBoundary>
          )}

          {resultsTab === 'montecarlo' && monteCarloResults && (
            <TabErrorBoundary tabName="Monte Carlo" key="montecarlo">
              <MonteCarloResultsPanel
                monteCarloResults={monteCarloResults}
                initialCapital={capital}
              />
            </TabErrorBoundary>
          )}

          {resultsTab === 'optimization' && optimizationResults && (
            <TabErrorBoundary tabName="Optimization" key="optimization">
              <OptimizationHeatmap
                results={optimizationResults}
                objective={optimizationObjective}
              />
            </TabErrorBoundary>
          )}

          {resultsTab === 'regime' && regimeAnalysis && (
            <TabErrorBoundary tabName="Regime Analysis" key="regime">
              <RegimeTab regimeAnalysis={regimeAnalysis} />
            </TabErrorBoundary>
          )}

          {resultsTab === 'quality' && dataQuality && (
            <TabErrorBoundary tabName="Data Quality" key="quality">
              <DataQualityTab dataQuality={dataQuality} />
            </TabErrorBoundary>
          )}

          {resultsTab === 'comparison' && comparisonResults?.length >= 2 && (
            <TabErrorBoundary tabName="Comparison" key="comparison">
              <ComparisonTab comparisonResults={comparisonResults} />
            </TabErrorBoundary>
          )}

          {resultsTab === 'factors' && factorAnalysis && (
            <TabErrorBoundary tabName="Factors" key="factors">
              <FactorsTab factorAnalysis={factorAnalysis} />
            </TabErrorBoundary>
          )}

          {resultsTab === 'riskparity' && riskParityAnalysis && (
            <TabErrorBoundary tabName="Risk Parity" key="riskparity">
              <RiskParityTab
                riskParityAnalysis={riskParityAnalysis}
                selectedSymbols={selectedSymbols}
              />
            </TabErrorBoundary>
          )}

          {resultsTab === 'frontier' && efficientFrontier && (
            <TabErrorBoundary tabName="Efficient Frontier" key="frontier">
              <EfficientFrontierTab
                efficientFrontier={efficientFrontier}
                selectedSymbols={selectedSymbols}
              />
            </TabErrorBoundary>
          )}

          {resultsTab === 'blacklitterman' && blackLittermanAnalysis && (
            <TabErrorBoundary tabName="Black-Litterman" key="blacklitterman">
              <BlackLittermanTab
                blackLittermanAnalysis={blackLittermanAnalysis}
                selectedSymbols={selectedSymbols}
              />
            </TabErrorBoundary>
          )}
        </div>
      </Card>
    </div>
  )
}
