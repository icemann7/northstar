/**
 * Backtest Context Provider
 *
 * Provides centralized state management for the Backtest page using useReducer.
 * Replaces 70+ individual useState calls with a single organized state tree.
 */

import { createContext, useContext, useReducer, useCallback, useEffect } from 'react'
import { backtestReducer, initialState, actions, ACTIONS } from './backtestReducer'
import { loadCustomStrategies } from '../../services/backtest/strategyCompiler'
import { STRATEGY_PARAMETERS, getStrategyParameterRanges } from '../../services/backtest/optimizer'

// Create context
const BacktestContext = createContext(null)
const BacktestDispatchContext = createContext(null)

/**
 * Backtest Provider Component
 * Wraps children with state and dispatch contexts
 */
export function BacktestProvider({ children }) {
  const [state, dispatch] = useReducer(backtestReducer, initialState)

  // Load custom strategies on mount
  useEffect(() => {
    const loaded = loadCustomStrategies()
    dispatch(actions.setCustomStrategies(loaded))
  }, [])

  // Update param ranges when strategy or optimization toggle changes
  useEffect(() => {
    if (state.features.enableOptimization && STRATEGY_PARAMETERS[state.config.strategy]) {
      dispatch(actions.setParamRanges(getStrategyParameterRanges(state.config.strategy)))
    }
  }, [state.config.strategy, state.features.enableOptimization])

  return (
    <BacktestContext.Provider value={state}>
      <BacktestDispatchContext.Provider value={dispatch}>
        {children}
      </BacktestDispatchContext.Provider>
    </BacktestContext.Provider>
  )
}

/**
 * Hook to access backtest state
 * @returns {Object} Current backtest state
 */
export function useBacktestState() {
  const context = useContext(BacktestContext)
  if (context === null) {
    throw new Error('useBacktestState must be used within a BacktestProvider')
  }
  return context
}

/**
 * Hook to access dispatch function
 * @returns {Function} Dispatch function
 */
export function useBacktestDispatch() {
  const context = useContext(BacktestDispatchContext)
  if (context === null) {
    throw new Error('useBacktestDispatch must be used within a BacktestProvider')
  }
  return context
}

/**
 * Combined hook for state and dispatch with memoized action helpers
 * @returns {Object} State, dispatch, and action helpers
 */
export function useBacktest() {
  const state = useBacktestState()
  const dispatch = useBacktestDispatch()

  // Memoized action dispatchers
  const setAssetClass = useCallback(value => dispatch(actions.setAssetClass(value)), [dispatch])
  const toggleSymbol = useCallback(symbol => dispatch(actions.toggleSymbol(symbol)), [dispatch])
  const setStrategy = useCallback(value => dispatch(actions.setStrategy(value)), [dispatch])
  const setStartDate = useCallback(value => dispatch(actions.setStartDate(value)), [dispatch])
  const setEndDate = useCallback(value => dispatch(actions.setEndDate(value)), [dispatch])
  const setCapital = useCallback(value => dispatch(actions.setCapital(value)), [dispatch])
  const setCommission = useCallback(value => dispatch(actions.setCommission(value)), [dispatch])

  // Results actions
  const setResults = useCallback(value => dispatch(actions.setResults(value)), [dispatch])
  const setRawResults = useCallback(value => dispatch(actions.setRawResults(value)), [dispatch])
  const clearAllResults = useCallback(() => dispatch(actions.clearAllResults()), [dispatch])

  // UI actions
  const setIsRunning = useCallback(value => dispatch(actions.setIsRunning(value)), [dispatch])
  const setProgress = useCallback(value => dispatch(actions.setProgress(value)), [dispatch])
  const setError = useCallback(value => dispatch(actions.setError(value)), [dispatch])
  const setResultsTab = useCallback(value => dispatch(actions.setResultsTab(value)), [dispatch])
  const setShowAdvanced = useCallback(value => dispatch(actions.setShowAdvanced(value)), [dispatch])
  const setShowStrategyBuilder = useCallback(
    value => dispatch(actions.setShowStrategyBuilder(value)),
    [dispatch]
  )
  const setShowExportMenu = useCallback(
    value => dispatch(actions.setShowExportMenu(value)),
    [dispatch]
  )

  // Reset action
  const resetConfig = useCallback(() => dispatch(actions.resetConfig()), [dispatch])

  return {
    // State slices (for easier access)
    ...state,

    // Flat access to common state values
    assetClass: state.config.assetClass,
    selectedSymbols: state.config.selectedSymbols,
    strategy: state.config.strategy,
    startDate: state.config.startDate,
    endDate: state.config.endDate,
    capital: state.config.capital,
    commission: state.config.commission,

    // Results shortcuts
    results: state.results.main,
    rawResults: state.results.raw,
    validationResults: state.results.validation,
    benchmarkResults: state.results.benchmark,
    monteCarloResults: state.results.monteCarlo,
    optimizationResults: state.results.optimization,
    comparisonResults: state.results.comparison,
    extendedMetrics: state.results.extendedMetrics,
    regimeAnalysis: state.results.regimeAnalysis,
    dataQuality: state.results.dataQuality,
    portfolioAnalysis: state.results.portfolioAnalysis,
    rollingMetrics: state.results.rollingMetrics,

    // UI shortcuts
    isRunning: state.ui.isRunning,
    isRunningMonteCarlo: state.ui.isRunningMonteCarlo,
    isRunningOptimization: state.ui.isRunningOptimization,
    progress: state.ui.progress,
    error: state.ui.error,
    resultsTab: state.ui.resultsTab,
    showAdvanced: state.ui.showAdvanced,
    showStrategyBuilder: state.ui.showStrategyBuilder,
    showExportMenu: state.ui.showExportMenu,
    showCandlestickChart: state.ui.showCandlestickChart,
    selectedPriceChartSymbol: state.ui.selectedPriceChartSymbol,
    selectedRollingMetric: state.ui.selectedRollingMetric,

    // Feature shortcuts
    enableWalkForward: state.features.enableWalkForward,
    inSampleRatio: state.features.inSampleRatio,
    enableBenchmark: state.features.enableBenchmark,
    benchmark: state.features.benchmark,
    enableMonteCarlo: state.features.enableMonteCarlo,
    monteCarloSimulations: state.features.monteCarloSimulations,
    enableOptimization: state.features.enableOptimization,
    optimizationObjective: state.features.optimizationObjective,
    paramRanges: state.features.paramRanges,
    enableComparison: state.features.enableComparison,
    comparisonStrategies: state.features.comparisonStrategies,

    // Position sizing shortcuts
    positionSizingMethod: state.positionSizing.method,
    positionSizingPercent: state.positionSizing.percent,
    riskPerTrade: state.positionSizing.riskPerTrade,

    // Transaction cost shortcuts
    slippagePercent: state.transactionCosts.slippagePercent,
    slippageModel: state.transactionCosts.slippageModel,
    transactionCostModel: state.transactionCosts.model,
    bidAskSpread: state.transactionCosts.bidAskSpread,
    marketImpactCoeff: state.transactionCosts.marketImpactCoeff,
    enablePartialFills: state.transactionCosts.enablePartialFills,

    // Risk management shortcuts
    enableStopLoss: state.riskManagement.enableStopLoss,
    stopLossPercent: state.riskManagement.stopLossPercent,
    stopLossType: state.riskManagement.stopLossType,
    enableTakeProfit: state.riskManagement.enableTakeProfit,
    takeProfitPercent: state.riskManagement.takeProfitPercent,
    enableTrailingStop: state.riskManagement.enableTrailingStop,
    trailingStopPercent: state.riskManagement.trailingStopPercent,
    enableShortSelling: state.riskManagement.enableShortSelling,

    // Order settings shortcuts
    orderType: state.orderSettings.orderType,
    limitOffsetPercent: state.orderSettings.limitOffsetPercent,
    stopTriggerPercent: state.orderSettings.stopTriggerPercent,
    maxOpenPositions: state.orderSettings.maxOpenPositions,
    enableMaxPositions: state.orderSettings.enableMaxPositions,

    // Rebalancing shortcuts
    enableRebalancing: state.rebalancing.enabled,
    rebalanceFrequency: state.rebalancing.frequency,
    rebalanceThreshold: state.rebalancing.threshold,

    // Filter shortcuts
    sectorFilter: state.filters.sectorFilter,

    // Strategy shortcuts
    customStrategies: state.strategies.custom,
    currentStrategyDefinition: state.strategies.currentDefinition,

    // Dispatch
    dispatch,

    // Memoized actions
    setAssetClass,
    toggleSymbol,
    setStrategy,
    setStartDate,
    setEndDate,
    setCapital,
    setCommission,
    setResults,
    setRawResults,
    clearAllResults,
    setIsRunning,
    setProgress,
    setError,
    setResultsTab,
    setShowAdvanced,
    setShowStrategyBuilder,
    setShowExportMenu,
    resetConfig,

    // Direct action creators for less common operations
    actions,
  }
}

// Export everything needed
export { actions, ACTIONS, initialState }
export default BacktestContext
