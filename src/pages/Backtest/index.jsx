/**
 * Backtest Page - Main Orchestrator
 *
 * Coordinates backtest configuration, execution, and results display.
 * Uses decomposed components and hooks for better maintainability.
 */

import { useEffect, useMemo } from 'react'
import {
  FlaskConical,
  Play,
  RotateCcw,
  Loader2,
  Download,
  ChevronDown,
  AlertTriangle,
  X,
} from 'lucide-react'
import Card from '../../components/common/Card'
import { loadCustomStrategies } from '../../services/backtest/strategyCompiler'
import { getStrategyParameterRanges } from '../../services/backtest/optimizer'
import {
  exportTradeLog,
  exportEquityCurve,
  exportMetricsSummary,
  exportFullReport,
  exportMonteCarloResults,
  exportOptimizationResults,
  exportPDFReport,
  exportTradeLogPDF,
  exportMetricsSummaryPDF,
} from '../../utils/csvExport'

// Decomposed components and hooks
import { useBacktestState } from './useBacktestState'
import { useBacktestExecution } from './useBacktestExecution'
import BacktestConfig from './BacktestConfig'
import BacktestResults from './BacktestResults'
import { getAllStrategies } from './constants'

/**
 * Backtest - Main backtest page component
 */
export default function Backtest() {
  // Use centralized state management
  const { state, actions } = useBacktestState()

  const {
    isRunning,
    results,
    rawResults,
    error,
    progress,
    showExportMenu,
    customStrategies,
    strategy,
    startDate,
    endDate,
    selectedSymbols,
    enableOptimization,
    monteCarloResults,
    optimizationResults,
    lastRunConfig,
    capital,
    commission,
    assetClass,
    enableWalkForward,
    inSampleRatio,
    enableBenchmark,
    benchmark,
  } = state

  // Detect if config has changed since last run (dirty state)
  const isConfigDirty = useMemo(() => {
    // Debug logging to diagnose dirty state issue
    if (import.meta.env.DEV) {
      console.warn('[DirtyState] Check:', {
        hasLastRunConfig: !!lastRunConfig,
        hasResults: !!results,
        capital,
        savedCapital: lastRunConfig?.config?.capital,
      })
    }

    if (!lastRunConfig || !results) return false

    const currentConfig = {
      selectedSymbols: [...selectedSymbols].sort().join(','),
      strategy,
      startDate,
      endDate,
      capital,
      commission,
      assetClass,
      walkForwardEnabled: enableWalkForward,
      inSampleRatio,
      benchmarkEnabled: enableBenchmark,
      benchmarkSymbol: benchmark,
    }

    const savedConfig = {
      selectedSymbols: [...(lastRunConfig.config?.selectedSymbols || [])].sort().join(','),
      strategy: lastRunConfig.config?.strategy,
      startDate: lastRunConfig.config?.startDate,
      endDate: lastRunConfig.config?.endDate,
      capital: lastRunConfig.config?.capital,
      commission: lastRunConfig.config?.commission,
      assetClass: lastRunConfig.config?.assetClass,
      walkForwardEnabled: lastRunConfig.walkForwardEnabled,
      inSampleRatio: lastRunConfig.inSampleRatio,
      benchmarkEnabled: lastRunConfig.benchmarkEnabled,
      benchmarkSymbol: lastRunConfig.benchmarkSymbol,
    }

    const isDirty = JSON.stringify(currentConfig) !== JSON.stringify(savedConfig)

    if (import.meta.env.DEV && isDirty) {
      console.warn('[DirtyState] DIRTY detected:', { currentConfig, savedConfig })
    }

    return isDirty
  }, [
    lastRunConfig,
    results,
    selectedSymbols,
    strategy,
    startDate,
    endDate,
    capital,
    commission,
    assetClass,
    enableWalkForward,
    inSampleRatio,
    enableBenchmark,
    benchmark,
  ])

  // Update param ranges when strategy changes
  useEffect(() => {
    if (enableOptimization) {
      actions.setParamRanges(getStrategyParameterRanges(strategy))
    }
  }, [strategy, enableOptimization, actions])

  // Execution hooks
  const { handleRunBacktest, handleReset } = useBacktestExecution(state, actions, customStrategies)

  // Export handler
  const handleExport = type => {
    if (!results || !rawResults) return

    const filename = `backtest_${strategy}_${startDate}_${endDate}`

    switch (type) {
      case 'trades':
        exportTradeLog(rawResults.trades, `${filename}_trades.csv`)
        break
      case 'equity':
        exportEquityCurve(rawResults.equityWithDates, `${filename}_equity.csv`)
        break
      case 'metrics':
        exportMetricsSummary(rawResults.metrics, `${filename}_metrics.csv`)
        break
      case 'full':
        exportFullReport(rawResults, `${filename}_full_report.csv`)
        break
      case 'montecarlo':
        if (monteCarloResults) {
          exportMonteCarloResults(monteCarloResults, `${filename}_monte_carlo.csv`)
        }
        break
      case 'optimization':
        if (optimizationResults) {
          exportOptimizationResults(optimizationResults, `${filename}_optimization.csv`)
        }
        break
      case 'pdf_full':
        exportPDFReport(rawResults, {}, `${filename}_report.pdf`)
        break
      case 'pdf_trades':
        exportTradeLogPDF(rawResults.trades, `${filename}_trades.pdf`)
        break
      case 'pdf_metrics':
        exportMetricsSummaryPDF(rawResults.metrics, `${filename}_metrics.pdf`)
        break
      default:
        break
    }
    actions.setShowExportMenu(false)
  }

  // Save custom strategy handler
  const handleSaveStrategy = definition => {
    actions.setCurrentStrategyDefinition(definition)
    const loaded = loadCustomStrategies()
    actions.setCustomStrategies(loaded)
  }

  // Derived values
  const allStrategies = getAllStrategies(customStrategies)
  const selectedStrategy = allStrategies.find(s => s.id === strategy)
  const isPositive = results?.totalReturn >= 0

  return (
    <div className="page-container backtest-page">
      {/* Header */}
      <BacktestHeader
        results={results}
        selectedStrategy={selectedStrategy}
        startDate={startDate}
        endDate={endDate}
        isPositive={isPositive}
        showExportMenu={showExportMenu}
        setShowExportMenu={actions.setShowExportMenu}
        handleExport={handleExport}
        monteCarloResults={monteCarloResults}
        optimizationResults={optimizationResults}
      />

      <div className="backtest-layout">
        {/* Left Panel - Configuration */}
        <BacktestConfig
          state={state}
          actions={actions}
          customStrategies={customStrategies}
          onSaveStrategy={handleSaveStrategy}
          isRunning={isRunning}
        />

        {/* Right Panel - Actions + Results */}
        <div className="backtest-main">
          {/* Action Buttons */}
          <div className="backtest-actions">
            <button
              className={`btn btn-primary btn-lg btn-run ${isConfigDirty ? 'config-dirty' : ''}`}
              onClick={handleRunBacktest}
              disabled={isRunning || selectedSymbols.length === 0}
              title={
                selectedSymbols.length === 0
                  ? 'Select at least one symbol to run backtest'
                  : isConfigDirty
                    ? 'Parameters changed since last run'
                    : ''
              }
            >
              {isRunning ? (
                <>
                  <Loader2 size={18} className="spin" />
                  Running Backtest...
                </>
              ) : (
                <>
                  <Play size={18} />
                  Run Backtest
                  {isConfigDirty && (
                    <span className="dirty-indicator" title="Configuration changed since last run">
                      *
                    </span>
                  )}
                </>
              )}
            </button>
            {isRunning && (
              <button
                className="btn btn-danger btn-lg btn-cancel"
                onClick={actions.cancelBacktest}
                title="Cancel running backtest"
              >
                <X size={16} />
                Cancel
              </button>
            )}
            {results && !isRunning && (
              <button className="btn btn-secondary btn-lg" onClick={handleReset}>
                <RotateCcw size={16} />
                Reset
              </button>
            )}
          </div>

          {/* Progress Indicator */}
          {isRunning && progress.message && (
            <Card className="progress-card">
              <div className="progress-info">
                <Loader2 size={16} className="spin" />
                <span>{progress.message}</span>
              </div>
              <div className="progress-bar-container">
                <div className="progress-bar-fill" style={{ width: `${progress.progress}%` }} />
              </div>
              <span className="progress-percent">{Math.round(progress.progress)}%</span>
            </Card>
          )}

          {/* Error Display */}
          {error && (
            <Card className="error-card">
              <div className="error-content">
                <AlertTriangle size={20} />
                <div className="error-text">
                  <strong>Backtest Failed</strong>
                  <p>{error}</p>
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => actions.setError(null)}>
                <X size={14} />
              </button>
            </Card>
          )}

          {/* Results */}
          <BacktestResults state={state} actions={actions} />
        </div>
      </div>
    </div>
  )
}

/**
 * BacktestHeader - Page header with summary bar
 */
function BacktestHeader({
  results,
  selectedStrategy,
  startDate,
  endDate,
  isPositive,
  showExportMenu,
  setShowExportMenu,
  handleExport,
  monteCarloResults,
  optimizationResults,
}) {
  return (
    <div className="backtest-header">
      <div className="page-header">
        <h1 className="page-title">
          <FlaskConical size={28} />
          Backtest Laboratory
        </h1>
        <p className="page-subtitle">Test your trading strategies with historical data</p>
      </div>

      {results && (
        <div className="backtest-summary-bar">
          <div className="summary-item">
            <span className="summary-label">Strategy</span>
            <span className="summary-value">{selectedStrategy?.name}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Period</span>
            <span className="summary-value">
              {startDate} → {endDate}
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Symbols</span>
            <span className="summary-value">{results.symbols.join(', ')}</span>
          </div>
          <div className={`summary-item highlight ${isPositive ? 'positive' : 'negative'}`}>
            <span className="summary-label">Return</span>
            <span className="summary-value">
              {isPositive ? '+' : ''}
              {results.totalReturn}%
            </span>
          </div>

          {/* Export Button */}
          <div className="export-dropdown">
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setShowExportMenu(!showExportMenu)}
            >
              <Download size={14} />
              Export
              <ChevronDown size={12} />
            </button>
            {showExportMenu && (
              <div className="export-menu">
                <div className="export-menu-section">
                  <span className="export-menu-label">CSV Export</span>
                  <button onClick={() => handleExport('trades')}>Trade Log</button>
                  <button onClick={() => handleExport('equity')}>Equity Curve</button>
                  <button onClick={() => handleExport('metrics')}>Metrics Summary</button>
                  <button onClick={() => handleExport('full')}>Full Report</button>
                  {monteCarloResults && (
                    <button onClick={() => handleExport('montecarlo')}>Monte Carlo Results</button>
                  )}
                  {optimizationResults && (
                    <button onClick={() => handleExport('optimization')}>
                      Optimization Results
                    </button>
                  )}
                </div>
                <div className="export-menu-section">
                  <span className="export-menu-label">PDF Export</span>
                  <button onClick={() => handleExport('pdf_full')}>Full Report</button>
                  <button onClick={() => handleExport('pdf_trades')}>Trade Log</button>
                  <button onClick={() => handleExport('pdf_metrics')}>Metrics Summary</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
