/**
 * Backtest State Management Hook
 *
 * Centralizes all backtest state using useReducer for maintainability.
 * Replaces 49 individual useState calls with a single reducer.
 */

import { useReducer, useCallback, useEffect } from 'react'
import { POSITION_SIZING_METHODS } from '../../services/backtest/positionSizing'
import { OPTIMIZATION_OBJECTIVES } from '../../services/backtest/optimizer'
import { loadCustomStrategies } from '../../services/backtest/strategyCompiler'

// Action Types
export const ACTIONS = {
  // Config actions
  SET_ASSET_CLASS: 'SET_ASSET_CLASS',
  SET_SELECTED_SYMBOLS: 'SET_SELECTED_SYMBOLS',
  TOGGLE_SYMBOL: 'TOGGLE_SYMBOL',
  SET_STRATEGY: 'SET_STRATEGY',
  SET_DATE_RANGE: 'SET_DATE_RANGE',
  SET_CAPITAL: 'SET_CAPITAL',
  SET_COMMISSION: 'SET_COMMISSION',

  // Results actions
  SET_RESULTS: 'SET_RESULTS',
  CLEAR_RESULTS: 'CLEAR_RESULTS',
  SET_RUNNING: 'SET_RUNNING',
  SET_PROGRESS: 'SET_PROGRESS',
  SET_ERROR: 'SET_ERROR',
  SET_RESULTS_TAB: 'SET_RESULTS_TAB',
  SET_ABORT_CONTROLLER: 'SET_ABORT_CONTROLLER',

  // Advanced config actions
  TOGGLE_ADVANCED: 'TOGGLE_ADVANCED',
  TOGGLE_STRATEGY_BUILDER: 'TOGGLE_STRATEGY_BUILDER',
  SET_WALK_FORWARD: 'SET_WALK_FORWARD',
  SET_BENCHMARK: 'SET_BENCHMARK',
  SET_POSITION_SIZING: 'SET_POSITION_SIZING',
  SET_SLIPPAGE: 'SET_SLIPPAGE',
  SET_MONTE_CARLO: 'SET_MONTE_CARLO',
  SET_OPTIMIZATION: 'SET_OPTIMIZATION',
  SET_RISK_MANAGEMENT: 'SET_RISK_MANAGEMENT',
  SET_ORDER_TYPE: 'SET_ORDER_TYPE',
  SET_TRANSACTION_COSTS: 'SET_TRANSACTION_COSTS',

  // Analysis results
  SET_EXTENDED_METRICS: 'SET_EXTENDED_METRICS',
  SET_REGIME_ANALYSIS: 'SET_REGIME_ANALYSIS',
  SET_FACTOR_ANALYSIS: 'SET_FACTOR_ANALYSIS',
  SET_RISK_PARITY_ANALYSIS: 'SET_RISK_PARITY_ANALYSIS',
  SET_EFFICIENT_FRONTIER: 'SET_EFFICIENT_FRONTIER',
  SET_BLACK_LITTERMAN_ANALYSIS: 'SET_BLACK_LITTERMAN_ANALYSIS',
  SET_BLACK_LITTERMAN_VIEWS: 'SET_BLACK_LITTERMAN_VIEWS',
  SET_BLACK_LITTERMAN_DELTA: 'SET_BLACK_LITTERMAN_DELTA',
  SET_BLACK_LITTERMAN_TAU: 'SET_BLACK_LITTERMAN_TAU',
  SET_DATA_QUALITY: 'SET_DATA_QUALITY',
  SET_PORTFOLIO_ANALYSIS: 'SET_PORTFOLIO_ANALYSIS',
  SET_ROLLING_METRICS: 'SET_ROLLING_METRICS',
  SET_VALIDATION_RESULTS: 'SET_VALIDATION_RESULTS',
  SET_BENCHMARK_RESULTS: 'SET_BENCHMARK_RESULTS',
  SET_MONTE_CARLO_RESULTS: 'SET_MONTE_CARLO_RESULTS',
  SET_OPTIMIZATION_RESULTS: 'SET_OPTIMIZATION_RESULTS',
  SET_COMPARISON_RESULTS: 'SET_COMPARISON_RESULTS',

  // UI state
  SET_SHOW_EXPORT_MENU: 'SET_SHOW_EXPORT_MENU',
  SET_CANDLESTICK_CHART: 'SET_CANDLESTICK_CHART',
  SET_CUSTOM_STRATEGIES: 'SET_CUSTOM_STRATEGIES',
  SET_STRATEGY_DEFINITION: 'SET_STRATEGY_DEFINITION',
  SET_SECTOR_FILTER: 'SET_SECTOR_FILTER',
  SET_ROLLING_METRIC_TYPE: 'SET_ROLLING_METRIC_TYPE',

  // Bulk updates
  UPDATE_CONFIG: 'UPDATE_CONFIG',
  RESET_STATE: 'RESET_STATE'
}

// Initial State
const initialState = {
  // Basic config
  config: {
    assetClass: 'stocks',
    selectedSymbols: ['AAPL', 'MSFT'],
    strategy: 'rsi_momentum',
    startDate: '2023-01-01',
    endDate: '2024-01-01',
    capital: '10000',
    commission: '0.001'
  },

  // Results
  results: {
    data: null,
    raw: null,
    isRunning: false,
    progress: { message: '', progress: 0 },
    error: null,
    activeTab: 'performance',
    abortController: null
  },

  // Advanced options
  advanced: {
    showAdvanced: false,
    showStrategyBuilder: false,

    // Walk-Forward
    walkForward: {
      enabled: false,
      inSampleRatio: 0.7,
      results: null
    },

    // Benchmark
    benchmark: {
      enabled: false,
      symbol: 'SPY',
      results: null
    },

    // Position Sizing
    positionSizing: {
      method: POSITION_SIZING_METHODS.FIXED_PERCENT,
      percent: '95',
      riskPerTrade: '2'
    },

    // Slippage
    slippage: {
      model: 'percentage',
      percent: '0.1'
    },

    // Monte Carlo
    monteCarlo: {
      enabled: false,
      simulations: '1000',
      results: null,
      isRunning: false
    },

    // Optimization
    optimization: {
      enabled: false,
      objective: OPTIMIZATION_OBJECTIVES.SHARPE_RATIO,
      paramRanges: {},
      results: null,
      isRunning: false
    },

    // Transaction Costs
    transactionCosts: {
      model: 'percentage',
      bidAskSpread: '10',
      marketImpactCoeff: '0.1',
      enablePartialFills: false
    },

    // Risk Management
    riskManagement: {
      stopLoss: { enabled: false, percent: '5', type: 'percent' },
      takeProfit: { enabled: false, percent: '10' },
      trailingStop: { enabled: false, percent: '5' }
    },

    // Order Type
    orderType: {
      type: 'market',
      limitOffsetPercent: '0.5',
      stopTriggerPercent: '1'
    },

    // Short Selling
    enableShortSelling: false,

    // Max Positions
    maxPositions: {
      enabled: false,
      max: '5'
    },

    // Strategy Comparison
    comparison: {
      enabled: false,
      strategies: ['rsi_momentum', 'ma_crossover'],
      results: null
    },

    // Portfolio Rebalancing
    rebalancing: {
      enabled: false,
      frequency: 'monthly',
      threshold: '5'
    }
  },

  // Extended Analytics
  analytics: {
    extendedMetrics: null,
    regimeAnalysis: null,
    factorAnalysis: null,
    riskParityAnalysis: null,
    efficientFrontier: null,
    blackLittermanAnalysis: null,
    blackLittermanViews: [],
    blackLittermanDelta: 2.5,
    blackLittermanTau: 0.05,
    dataQuality: null,
    portfolioAnalysis: null,
    rollingMetrics: null,
    selectedRollingMetric: 'rollingSharpe'
  },

  // UI State
  ui: {
    showExportMenu: false,
    showCandlestickChart: true,
    selectedPriceChartSymbol: null,
    sectorFilter: 'all',
    customStrategies: [],
    currentStrategyDefinition: null
  }
}

// Reducer
function backtestReducer(state, action) {
  switch (action.type) {
    // Config actions
    case ACTIONS.SET_ASSET_CLASS:
      return {
        ...state,
        config: { ...state.config, assetClass: action.payload, selectedSymbols: [] }
      }

    case ACTIONS.SET_SELECTED_SYMBOLS:
      return {
        ...state,
        config: { ...state.config, selectedSymbols: action.payload }
      }

    case ACTIONS.TOGGLE_SYMBOL: {
      const symbol = action.payload
      const current = state.config.selectedSymbols
      const updated = current.includes(symbol)
        ? current.filter(s => s !== symbol)
        : [...current, symbol]
      return {
        ...state,
        config: { ...state.config, selectedSymbols: updated }
      }
    }

    case ACTIONS.SET_STRATEGY:
      return {
        ...state,
        config: { ...state.config, strategy: action.payload }
      }

    case ACTIONS.SET_DATE_RANGE:
      return {
        ...state,
        config: {
          ...state.config,
          startDate: action.payload.startDate ?? state.config.startDate,
          endDate: action.payload.endDate ?? state.config.endDate
        }
      }

    case ACTIONS.SET_CAPITAL:
      return {
        ...state,
        config: { ...state.config, capital: action.payload }
      }

    case ACTIONS.SET_COMMISSION:
      return {
        ...state,
        config: { ...state.config, commission: action.payload }
      }

    // Results actions
    case ACTIONS.SET_RESULTS:
      return {
        ...state,
        results: {
          ...state.results,
          data: action.payload.data,
          raw: action.payload.raw,
          isRunning: false,
          error: null
        }
      }

    case ACTIONS.CLEAR_RESULTS:
      return {
        ...state,
        results: { ...initialState.results },
        analytics: { ...initialState.analytics },
        advanced: {
          ...state.advanced,
          walkForward: { ...state.advanced.walkForward, results: null },
          benchmark: { ...state.advanced.benchmark, results: null },
          monteCarlo: { ...state.advanced.monteCarlo, results: null },
          optimization: { ...state.advanced.optimization, results: null },
          comparison: { ...state.advanced.comparison, results: null }
        }
      }

    case ACTIONS.SET_RUNNING:
      return {
        ...state,
        results: { ...state.results, isRunning: action.payload }
      }

    case ACTIONS.SET_PROGRESS:
      return {
        ...state,
        results: { ...state.results, progress: action.payload }
      }

    case ACTIONS.SET_ERROR:
      return {
        ...state,
        results: { ...state.results, error: action.payload, isRunning: false }
      }

    case ACTIONS.SET_RESULTS_TAB:
      return {
        ...state,
        results: { ...state.results, activeTab: action.payload }
      }

    case ACTIONS.SET_ABORT_CONTROLLER:
      return {
        ...state,
        results: { ...state.results, abortController: action.payload }
      }

    // Advanced config actions
    case ACTIONS.TOGGLE_ADVANCED:
      return {
        ...state,
        advanced: { ...state.advanced, showAdvanced: !state.advanced.showAdvanced }
      }

    case ACTIONS.TOGGLE_STRATEGY_BUILDER:
      return {
        ...state,
        advanced: { ...state.advanced, showStrategyBuilder: !state.advanced.showStrategyBuilder }
      }

    case ACTIONS.SET_WALK_FORWARD:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          walkForward: { ...state.advanced.walkForward, ...action.payload }
        }
      }

    case ACTIONS.SET_BENCHMARK:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          benchmark: { ...state.advanced.benchmark, ...action.payload }
        }
      }

    case ACTIONS.SET_POSITION_SIZING:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          positionSizing: { ...state.advanced.positionSizing, ...action.payload }
        }
      }

    case ACTIONS.SET_SLIPPAGE:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          slippage: { ...state.advanced.slippage, ...action.payload }
        }
      }

    case ACTIONS.SET_MONTE_CARLO:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          monteCarlo: { ...state.advanced.monteCarlo, ...action.payload }
        }
      }

    case ACTIONS.SET_OPTIMIZATION:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          optimization: { ...state.advanced.optimization, ...action.payload }
        }
      }

    case ACTIONS.SET_RISK_MANAGEMENT:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          riskManagement: { ...state.advanced.riskManagement, ...action.payload }
        }
      }

    case ACTIONS.SET_ORDER_TYPE:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          orderType: { ...state.advanced.orderType, ...action.payload }
        }
      }

    case ACTIONS.SET_TRANSACTION_COSTS:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          transactionCosts: { ...state.advanced.transactionCosts, ...action.payload }
        }
      }

    // Analysis results
    case ACTIONS.SET_EXTENDED_METRICS:
      return {
        ...state,
        analytics: { ...state.analytics, extendedMetrics: action.payload }
      }

    case ACTIONS.SET_REGIME_ANALYSIS:
      return {
        ...state,
        analytics: { ...state.analytics, regimeAnalysis: action.payload }
      }

    case ACTIONS.SET_FACTOR_ANALYSIS:
      return {
        ...state,
        analytics: { ...state.analytics, factorAnalysis: action.payload }
      }

    case ACTIONS.SET_RISK_PARITY_ANALYSIS:
      return {
        ...state,
        analytics: { ...state.analytics, riskParityAnalysis: action.payload }
      }

    case ACTIONS.SET_EFFICIENT_FRONTIER:
      return {
        ...state,
        analytics: { ...state.analytics, efficientFrontier: action.payload }
      }

    case ACTIONS.SET_BLACK_LITTERMAN_ANALYSIS:
      return {
        ...state,
        analytics: { ...state.analytics, blackLittermanAnalysis: action.payload }
      }

    case ACTIONS.SET_BLACK_LITTERMAN_VIEWS:
      return {
        ...state,
        analytics: { ...state.analytics, blackLittermanViews: action.payload }
      }

    case ACTIONS.SET_BLACK_LITTERMAN_DELTA:
      return {
        ...state,
        analytics: { ...state.analytics, blackLittermanDelta: action.payload }
      }

    case ACTIONS.SET_BLACK_LITTERMAN_TAU:
      return {
        ...state,
        analytics: { ...state.analytics, blackLittermanTau: action.payload }
      }

    case ACTIONS.SET_DATA_QUALITY:
      return {
        ...state,
        analytics: { ...state.analytics, dataQuality: action.payload }
      }

    case ACTIONS.SET_PORTFOLIO_ANALYSIS:
      return {
        ...state,
        analytics: { ...state.analytics, portfolioAnalysis: action.payload }
      }

    case ACTIONS.SET_ROLLING_METRICS:
      return {
        ...state,
        analytics: { ...state.analytics, rollingMetrics: action.payload }
      }

    case ACTIONS.SET_VALIDATION_RESULTS:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          walkForward: { ...state.advanced.walkForward, results: action.payload }
        }
      }

    case ACTIONS.SET_BENCHMARK_RESULTS:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          benchmark: { ...state.advanced.benchmark, results: action.payload }
        }
      }

    case ACTIONS.SET_MONTE_CARLO_RESULTS:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          monteCarlo: { ...state.advanced.monteCarlo, results: action.payload, isRunning: false }
        }
      }

    case ACTIONS.SET_OPTIMIZATION_RESULTS:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          optimization: { ...state.advanced.optimization, results: action.payload, isRunning: false }
        }
      }

    case ACTIONS.SET_COMPARISON_RESULTS:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          comparison: { ...state.advanced.comparison, results: action.payload }
        }
      }

    // UI State
    case ACTIONS.SET_SHOW_EXPORT_MENU:
      return {
        ...state,
        ui: { ...state.ui, showExportMenu: action.payload }
      }

    case ACTIONS.SET_CANDLESTICK_CHART:
      return {
        ...state,
        ui: {
          ...state.ui,
          showCandlestickChart: action.payload.show ?? state.ui.showCandlestickChart,
          selectedPriceChartSymbol: action.payload.symbol ?? state.ui.selectedPriceChartSymbol
        }
      }

    case ACTIONS.SET_CUSTOM_STRATEGIES:
      return {
        ...state,
        ui: { ...state.ui, customStrategies: action.payload }
      }

    case ACTIONS.SET_STRATEGY_DEFINITION:
      return {
        ...state,
        ui: { ...state.ui, currentStrategyDefinition: action.payload }
      }

    case ACTIONS.SET_SECTOR_FILTER:
      return {
        ...state,
        ui: { ...state.ui, sectorFilter: action.payload }
      }

    case ACTIONS.SET_ROLLING_METRIC_TYPE:
      return {
        ...state,
        analytics: { ...state.analytics, selectedRollingMetric: action.payload }
      }

    // Bulk updates
    case ACTIONS.UPDATE_CONFIG:
      return {
        ...state,
        config: { ...state.config, ...action.payload }
      }

    case ACTIONS.RESET_STATE:
      return { ...initialState }

    default:
      return state
  }
}

/**
 * Custom hook for backtest state management
 */
export function useBacktestState() {
  const [state, dispatch] = useReducer(backtestReducer, initialState)

  // Load custom strategies on mount
  useEffect(() => {
    const loaded = loadCustomStrategies()
    dispatch({ type: ACTIONS.SET_CUSTOM_STRATEGIES, payload: loaded })
  }, [])

  // Action creators for convenience
  const actions = {
    // Config
    setAssetClass: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_ASSET_CLASS, payload: value }), []),
    setSelectedSymbols: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_SELECTED_SYMBOLS, payload: value }), []),
    toggleSymbol: useCallback((symbol) =>
      dispatch({ type: ACTIONS.TOGGLE_SYMBOL, payload: symbol }), []),
    setStrategy: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_STRATEGY, payload: value }), []),
    setDateRange: useCallback((startDate, endDate) =>
      dispatch({ type: ACTIONS.SET_DATE_RANGE, payload: { startDate, endDate } }), []),
    setCapital: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_CAPITAL, payload: value }), []),
    setCommission: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_COMMISSION, payload: value }), []),

    // Results
    setResults: useCallback((data, raw) =>
      dispatch({ type: ACTIONS.SET_RESULTS, payload: { data, raw } }), []),
    clearResults: useCallback(() =>
      dispatch({ type: ACTIONS.CLEAR_RESULTS }), []),
    setRunning: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_RUNNING, payload: value }), []),
    setProgress: useCallback((message, progress) =>
      dispatch({ type: ACTIONS.SET_PROGRESS, payload: { message, progress } }), []),
    setError: useCallback((error) =>
      dispatch({ type: ACTIONS.SET_ERROR, payload: error }), []),
    setResultsTab: useCallback((tab) =>
      dispatch({ type: ACTIONS.SET_RESULTS_TAB, payload: tab }), []),
    setAbortController: useCallback((controller) =>
      dispatch({ type: ACTIONS.SET_ABORT_CONTROLLER, payload: controller }), []),
    cancelBacktest: useCallback(() => {
      if (state.results.abortController) {
        state.results.abortController.abort()
        dispatch({ type: ACTIONS.SET_ABORT_CONTROLLER, payload: null })
        dispatch({ type: ACTIONS.SET_RUNNING, payload: false })
        dispatch({ type: ACTIONS.SET_PROGRESS, payload: { message: 'Cancelled', progress: 0 } })
      }
    }, [state.results.abortController]),

    // Advanced
    toggleAdvanced: useCallback(() =>
      dispatch({ type: ACTIONS.TOGGLE_ADVANCED }), []),
    toggleStrategyBuilder: useCallback(() =>
      dispatch({ type: ACTIONS.TOGGLE_STRATEGY_BUILDER }), []),
    setWalkForward: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_WALK_FORWARD, payload: value }), []),
    setBenchmark: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_BENCHMARK, payload: value }), []),
    setPositionSizing: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_POSITION_SIZING, payload: value }), []),
    setSlippage: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_SLIPPAGE, payload: value }), []),
    setMonteCarlo: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_MONTE_CARLO, payload: value }), []),
    setOptimization: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_OPTIMIZATION, payload: value }), []),
    setRiskManagement: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_RISK_MANAGEMENT, payload: value }), []),
    setOrderType: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_ORDER_TYPE, payload: value }), []),
    setTransactionCosts: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_TRANSACTION_COSTS, payload: value }), []),

    // Analytics
    setExtendedMetrics: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_EXTENDED_METRICS, payload: value }), []),
    setRegimeAnalysis: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_REGIME_ANALYSIS, payload: value }), []),
    setFactorAnalysis: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_FACTOR_ANALYSIS, payload: value }), []),
    setDataQuality: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_DATA_QUALITY, payload: value }), []),
    setPortfolioAnalysis: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_PORTFOLIO_ANALYSIS, payload: value }), []),
    setRollingMetrics: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_ROLLING_METRICS, payload: value }), []),
    setValidationResults: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_VALIDATION_RESULTS, payload: value }), []),
    setBenchmarkResults: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_BENCHMARK_RESULTS, payload: value }), []),
    setMonteCarloResults: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_MONTE_CARLO_RESULTS, payload: value }), []),
    setOptimizationResults: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_OPTIMIZATION_RESULTS, payload: value }), []),
    setComparisonResults: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_COMPARISON_RESULTS, payload: value }), []),
    setRiskParityAnalysis: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_RISK_PARITY_ANALYSIS, payload: value }), []),
    setEfficientFrontier: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_EFFICIENT_FRONTIER, payload: value }), []),
    setBlackLittermanAnalysis: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_BLACK_LITTERMAN_ANALYSIS, payload: value }), []),
    setBlackLittermanViews: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_BLACK_LITTERMAN_VIEWS, payload: value }), []),
    setBlackLittermanDelta: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_BLACK_LITTERMAN_DELTA, payload: value }), []),
    setBlackLittermanTau: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_BLACK_LITTERMAN_TAU, payload: value }), []),

    // UI
    setShowExportMenu: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_SHOW_EXPORT_MENU, payload: value }), []),
    setCandlestickChart: useCallback((show, symbol) =>
      dispatch({ type: ACTIONS.SET_CANDLESTICK_CHART, payload: { show, symbol } }), []),
    setCustomStrategies: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_CUSTOM_STRATEGIES, payload: value }), []),
    setStrategyDefinition: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_STRATEGY_DEFINITION, payload: value }), []),
    setSectorFilter: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_SECTOR_FILTER, payload: value }), []),
    setRollingMetricType: useCallback((value) =>
      dispatch({ type: ACTIONS.SET_ROLLING_METRIC_TYPE, payload: value }), []),

    // Bulk
    updateConfig: useCallback((config) =>
      dispatch({ type: ACTIONS.UPDATE_CONFIG, payload: config }), []),
    resetState: useCallback(() =>
      dispatch({ type: ACTIONS.RESET_STATE }), [])
  }

  return { state, dispatch, actions }
}

export default useBacktestState
