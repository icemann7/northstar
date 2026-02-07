/**
 * Backtest Page - Main Orchestrator
 *
 * Coordinates backtest configuration, execution, and results display.
 * Uses decomposed components and hooks for better maintainability.
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import {
  FlaskConical,
  Play,
  RotateCcw,
  Loader2,
  Download,
  ChevronDown,
  AlertTriangle,
  X,
  PanelLeft,
  History,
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
import SuccessAnimation from '../../components/common/SuccessAnimation'
import { NLInput, RunHistoryPanel } from './components'
import { getAllStrategies } from './constants'
import { getSharedConfig } from '../../hooks/useShareableLink'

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

  // Config panel visibility - shown by default, hidden after a successful run
  const [showConfig, setShowConfig] = useState(true)

  // Run history panel
  const [showHistory, setShowHistory] = useState(false)
  const handleLoadRun = useCallback(
    run => {
      if (run.config) {
        if (run.config.strategy) actions.setStrategy(run.config.strategy)
        if (run.config.symbols) actions.setSelectedSymbols(run.config.symbols)
        if (run.config.startDate) actions.setStartDate(run.config.startDate)
        if (run.config.endDate) actions.setEndDate(run.config.endDate)
        if (run.config.capital) actions.setCapital(String(run.config.capital))
        if (run.config.commission) actions.setCommission(String(run.config.commission))
        if (run.config.assetClass) actions.setAssetClass(run.config.assetClass)
      }
      if (run.results) {
        actions.setResults(run.results)
      }
    },
    [actions]
  )

  // Shared config from URL
  const [sharedConfigLoaded, setSharedConfigLoaded] = useState(false)

  // Load shared config from URL on mount
  useEffect(() => {
    const shared = getSharedConfig()
    if (shared) {
      if (shared.strategy) actions.setStrategy(shared.strategy)
      if (shared.symbols) actions.setSelectedSymbols(shared.symbols)
      if (shared.startDate) actions.setStartDate(shared.startDate)
      if (shared.endDate) actions.setEndDate(shared.endDate)
      if (shared.capital) actions.setCapital(String(shared.capital))
      if (shared.commission) actions.setCommission(String(shared.commission))
      if (shared.assetClass) actions.setAssetClass(shared.assetClass)
      setSharedConfigLoaded(true)
      // Clean URL
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Config layout mode: 'side' (side panel) or 'off' (hidden)
  const [configMode, setConfigMode] = useState('side')

  // Success animation state
  const [showSuccess, setShowSuccess] = useState(false)
  const prevRunning = useRef(false)
  useEffect(() => {
    if (prevRunning.current && !isRunning && results) {
      setShowSuccess(true)
    }
    prevRunning.current = isRunning
  }, [isRunning, results])

  // Resizable side panel width with localStorage persistence
  const [configPanelWidth, setConfigPanelWidth] = useState(() => {
    try {
      const saved = localStorage.getItem('northstar-config-panel-width')
      return saved ? parseInt(saved, 10) : 380
    } catch {
      return 380
    }
  })

  // Ref to get latest width in mouseup closure
  const configWidthRef = useRef(configPanelWidth)
  useEffect(() => {
    configWidthRef.current = configPanelWidth
  }, [configPanelWidth])

  // Resize handle drag logic
  const handleResizeStart = useCallback(
    e => {
      e.preventDefault()
      const startX = e.clientX
      const startWidth = configPanelWidth

      const handleMouseMove = moveEvent => {
        const delta = moveEvent.clientX - startX
        const newWidth = Math.min(Math.max(startWidth + delta, 300), 600)
        setConfigPanelWidth(newWidth)
      }

      const handleMouseUp = () => {
        document.removeEventListener('mousemove', handleMouseMove)
        document.removeEventListener('mouseup', handleMouseUp)
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
        try {
          localStorage.setItem('northstar-config-panel-width', String(configWidthRef.current))
        } catch {
          // Ignore localStorage errors
        }
      }

      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
    },
    [configPanelWidth]
  )

  // (auto-hide removed — side panel controlled by configMode)

  // Execution hooks
  const { handleRunBacktest: _handleRunBacktest, handleReset: _handleReset } = useBacktestExecution(
    state,
    actions,
    customStrategies
  )

  // Wrap handleReset to re-show config and reset layout mode
  const handleReset = () => {
    _handleReset()
    setShowConfig(true)
    setConfigMode('side')
  }

  // Use the original run handler directly
  const handleRunBacktest = _handleRunBacktest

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

      {/* Shared Config Banner */}
      {sharedConfigLoaded && (
        <div className="shared-config-banner" role="status">
          <span>Configuration loaded from shared link</span>
          <button onClick={() => setSharedConfigLoaded(false)} aria-label="Dismiss">
            &times;
          </button>
        </div>
      )}

      {/* Config Panel - full width (only visible before first run) */}
      <div className={`backtest-config-panel ${!showConfig || results ? 'collapsed' : ''}`}>
        <BacktestConfig
          state={state}
          actions={actions}
          customStrategies={customStrategies}
          onSaveStrategy={handleSaveStrategy}
          isRunning={isRunning}
        />
      </div>

      {/* Natural Language Input */}
      <NLInput actions={actions} />

      {/* Run Bar - always visible */}
      <div className="backtest-run-bar">
        <div className="backtest-actions">
          {/* Toggle config buttons when results exist */}
          <button
            className="btn btn-secondary"
            onClick={() => setShowHistory(true)}
            title="View run history"
          >
            <History size={14} />
          </button>
          {results && !isRunning && (
            <button
              className={`btn btn-secondary ${configMode === 'side' ? 'active' : ''}`}
              onClick={() => setConfigMode(configMode === 'side' ? 'off' : 'side')}
              title={configMode === 'side' ? 'Hide configuration' : 'Show configuration'}
            >
              <PanelLeft size={14} />
            </button>
          )}

          <button
            className={`btn btn-primary btn-run ${isConfigDirty ? 'config-dirty' : ''}`}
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
                <Loader2 size={16} className="spin" />
                Running...
              </>
            ) : (
              <>
                <Play size={16} />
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
              className="btn btn-danger btn-cancel"
              onClick={actions.cancelBacktest}
              title="Cancel running backtest"
            >
              <X size={14} />
              Cancel
            </button>
          )}
          {results && !isRunning && (
            <button className="btn btn-secondary" onClick={handleReset}>
              <RotateCcw size={14} />
              Reset
            </button>
          )}
        </div>

        {/* Inline Progress */}
        {isRunning && progress.message && (
          <div className="progress-inline" aria-live="polite" role="status">
            <div className="progress-bar-container">
              <div className="progress-bar-fill" style={{ width: `${progress.progress}%` }} />
            </div>
            <span className="progress-text">
              {progress.message} ({Math.round(progress.progress)}%)
            </span>
          </div>
        )}
      </div>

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

      {/* Side-by-side mode when results exist and side panel is active */}
      {configMode === 'side' && results && !isRunning ? (
        <div className="backtest-side-layout">
          <div className="backtest-side-config" style={{ width: configPanelWidth }}>
            <div className="side-config-header">
              <span className="side-config-title">Configuration</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setConfigMode('off')}>
                <X size={14} />
              </button>
            </div>
            <div className="side-config-body">
              <BacktestConfig
                state={state}
                actions={actions}
                customStrategies={customStrategies}
                onSaveStrategy={handleSaveStrategy}
                isRunning={isRunning}
              />
            </div>
          </div>
          <div
            className="backtest-side-resize-handle"
            onMouseDown={handleResizeStart}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize configuration panel"
            tabIndex={0}
          />
          <div className="backtest-side-results" style={{ flex: 1 }}>
            <BacktestResults state={state} actions={actions} />
          </div>
        </div>
      ) : (
        /* Results - full width (stacked mode or no results) */
        <BacktestResults state={state} actions={actions} />
      )}

      <SuccessAnimation
        show={showSuccess}
        message="Backtest Complete!"
        duration={2000}
        onComplete={() => setShowSuccess(false)}
      />

      <RunHistoryPanel
        show={showHistory}
        onClose={() => setShowHistory(false)}
        onLoadRun={handleLoadRun}
      />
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
