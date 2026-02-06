/**
 * Backtest State Management Hook
 *
 * Centralizes all backtest state using useReducer for maintainability.
 * Replaces 49 individual useState calls with a single reducer.
 */

import { useReducer, useCallback, useEffect, useMemo } from 'react'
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
  SET_RAW_RESULTS: 'SET_RAW_RESULTS',
  CLEAR_RESULTS: 'CLEAR_RESULTS',
  SET_RUNNING: 'SET_RUNNING',
  SET_PROGRESS: 'SET_PROGRESS',
  SET_ERROR: 'SET_ERROR',
  SET_RESULTS_TAB: 'SET_RESULTS_TAB',
  SET_ABORT_CONTROLLER: 'SET_ABORT_CONTROLLER',
  CAPTURE_RUN_CONFIG: 'CAPTURE_RUN_CONFIG',

  // Advanced config actions
  TOGGLE_ADVANCED: 'TOGGLE_ADVANCED',
  TOGGLE_STRATEGY_BUILDER: 'TOGGLE_STRATEGY_BUILDER',
  SET_SHOW_ADVANCED: 'SET_SHOW_ADVANCED',
  SET_SHOW_STRATEGY_BUILDER: 'SET_SHOW_STRATEGY_BUILDER',
  SET_WALK_FORWARD: 'SET_WALK_FORWARD',
  SET_BENCHMARK: 'SET_BENCHMARK',
  SET_POSITION_SIZING: 'SET_POSITION_SIZING',
  SET_SLIPPAGE: 'SET_SLIPPAGE',
  SET_MONTE_CARLO: 'SET_MONTE_CARLO',
  SET_OPTIMIZATION: 'SET_OPTIMIZATION',
  SET_RISK_MANAGEMENT: 'SET_RISK_MANAGEMENT',
  SET_ORDER_TYPE: 'SET_ORDER_TYPE',
  SET_TRANSACTION_COSTS: 'SET_TRANSACTION_COSTS',
  SET_MAX_POSITIONS: 'SET_MAX_POSITIONS',
  SET_REBALANCING: 'SET_REBALANCING',
  SET_COMPARISON: 'SET_COMPARISON',
  SET_ENABLE_SHORT_SELLING: 'SET_ENABLE_SHORT_SELLING',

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
  RESET_STATE: 'RESET_STATE',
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
    commission: '0.001',
  },

  // Results
  results: {
    data: null,
    raw: null,
    isRunning: false,
    progress: { message: '', progress: 0 },
    error: null,
    activeTab: 'performance',
    abortController: null,
    lastRunConfig: null, // Snapshot of config at last successful run for dirty state tracking
  },

  // Advanced options
  advanced: {
    showAdvanced: false,
    showStrategyBuilder: false,

    // Walk-Forward
    walkForward: {
      enabled: false,
      inSampleRatio: 0.7,
      results: null,
    },

    // Benchmark
    benchmark: {
      enabled: false,
      symbol: 'SPY',
      results: null,
    },

    // Position Sizing
    positionSizing: {
      method: POSITION_SIZING_METHODS.FIXED_PERCENT,
      percent: '95',
      riskPerTrade: '2',
    },

    // Slippage
    slippage: {
      model: 'percentage',
      percent: '0.1',
    },

    // Monte Carlo
    monteCarlo: {
      enabled: false,
      simulations: '1000',
      results: null,
      isRunning: false,
    },

    // Optimization
    optimization: {
      enabled: false,
      objective: OPTIMIZATION_OBJECTIVES.SHARPE_RATIO,
      paramRanges: {},
      results: null,
      isRunning: false,
    },

    // Transaction Costs
    transactionCosts: {
      model: 'percentage',
      bidAskSpread: '10',
      marketImpactCoeff: '0.1',
      enablePartialFills: false,
    },

    // Risk Management
    riskManagement: {
      stopLoss: { enabled: false, percent: '5', type: 'percent' },
      takeProfit: { enabled: false, percent: '10' },
      trailingStop: { enabled: false, percent: '5' },
    },

    // Order Type
    orderType: {
      type: 'market',
      limitOffsetPercent: '0.5',
      stopTriggerPercent: '1',
    },

    // Short Selling
    enableShortSelling: false,

    // Max Positions
    maxPositions: {
      enabled: false,
      max: '5',
    },

    // Strategy Comparison
    comparison: {
      enabled: false,
      strategies: ['rsi_momentum', 'ma_crossover'],
      results: null,
    },

    // Portfolio Rebalancing
    rebalancing: {
      enabled: false,
      frequency: 'monthly',
      threshold: '5',
    },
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
    selectedRollingMetric: 'rollingSharpe',
  },

  // UI State
  ui: {
    showExportMenu: false,
    showCandlestickChart: true,
    selectedPriceChartSymbol: null,
    sectorFilter: 'all',
    customStrategies: [],
    currentStrategyDefinition: null,
  },
}

// Reducer
function backtestReducer(state, action) {
  switch (action.type) {
    // Config actions
    case ACTIONS.SET_ASSET_CLASS:
      return {
        ...state,
        config: { ...state.config, assetClass: action.payload, selectedSymbols: [] },
      }

    case ACTIONS.SET_SELECTED_SYMBOLS:
      return {
        ...state,
        config: { ...state.config, selectedSymbols: action.payload },
      }

    case ACTIONS.TOGGLE_SYMBOL: {
      const symbol = action.payload
      const current = state.config.selectedSymbols
      const updated = current.includes(symbol)
        ? current.filter(s => s !== symbol)
        : [...current, symbol]
      return {
        ...state,
        config: { ...state.config, selectedSymbols: updated },
      }
    }

    case ACTIONS.SET_STRATEGY:
      return {
        ...state,
        config: { ...state.config, strategy: action.payload },
      }

    case ACTIONS.SET_DATE_RANGE:
      return {
        ...state,
        config: {
          ...state.config,
          startDate: action.payload.startDate ?? state.config.startDate,
          endDate: action.payload.endDate ?? state.config.endDate,
        },
      }

    case ACTIONS.SET_CAPITAL:
      return {
        ...state,
        config: { ...state.config, capital: action.payload },
      }

    case ACTIONS.SET_COMMISSION:
      return {
        ...state,
        config: { ...state.config, commission: action.payload },
      }

    // Results actions
    case ACTIONS.SET_RESULTS:
      return {
        ...state,
        results: {
          ...state.results,
          data: action.payload.data,
          isRunning: false,
          error: null,
        },
      }

    case ACTIONS.SET_RAW_RESULTS:
      return {
        ...state,
        results: {
          ...state.results,
          raw: action.payload,
        },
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
          comparison: { ...state.advanced.comparison, results: null },
        },
      }

    case ACTIONS.SET_RUNNING:
      return {
        ...state,
        results: { ...state.results, isRunning: action.payload },
      }

    case ACTIONS.SET_PROGRESS:
      return {
        ...state,
        results: { ...state.results, progress: action.payload },
      }

    case ACTIONS.SET_ERROR:
      return {
        ...state,
        results: { ...state.results, error: action.payload, isRunning: false },
      }

    case ACTIONS.SET_RESULTS_TAB:
      return {
        ...state,
        results: { ...state.results, activeTab: action.payload },
      }

    case ACTIONS.SET_ABORT_CONTROLLER:
      return {
        ...state,
        results: { ...state.results, abortController: action.payload },
      }

    case ACTIONS.CAPTURE_RUN_CONFIG:
      // Snapshot config and relevant advanced settings at run time for dirty state tracking
      return {
        ...state,
        results: {
          ...state.results,
          lastRunConfig: {
            config: { ...state.config },
            strategy: state.config.strategy,
            walkForwardEnabled: state.advanced.walkForward.enabled,
            inSampleRatio: state.advanced.walkForward.inSampleRatio,
            benchmarkEnabled: state.advanced.benchmark.enabled,
            benchmarkSymbol: state.advanced.benchmark.symbol,
          },
        },
      }

    // Advanced config actions
    case ACTIONS.TOGGLE_ADVANCED:
      return {
        ...state,
        advanced: { ...state.advanced, showAdvanced: !state.advanced.showAdvanced },
      }

    case ACTIONS.TOGGLE_STRATEGY_BUILDER:
      return {
        ...state,
        advanced: { ...state.advanced, showStrategyBuilder: !state.advanced.showStrategyBuilder },
      }

    case ACTIONS.SET_SHOW_ADVANCED:
      return {
        ...state,
        advanced: { ...state.advanced, showAdvanced: action.payload },
      }

    case ACTIONS.SET_SHOW_STRATEGY_BUILDER:
      return {
        ...state,
        advanced: { ...state.advanced, showStrategyBuilder: action.payload },
      }

    case ACTIONS.SET_WALK_FORWARD:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          walkForward: { ...state.advanced.walkForward, ...action.payload },
        },
      }

    case ACTIONS.SET_BENCHMARK:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          benchmark: { ...state.advanced.benchmark, ...action.payload },
        },
      }

    case ACTIONS.SET_POSITION_SIZING:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          positionSizing: { ...state.advanced.positionSizing, ...action.payload },
        },
      }

    case ACTIONS.SET_SLIPPAGE:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          slippage: { ...state.advanced.slippage, ...action.payload },
        },
      }

    case ACTIONS.SET_MONTE_CARLO:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          monteCarlo: { ...state.advanced.monteCarlo, ...action.payload },
        },
      }

    case ACTIONS.SET_OPTIMIZATION:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          optimization: { ...state.advanced.optimization, ...action.payload },
        },
      }

    case ACTIONS.SET_RISK_MANAGEMENT: {
      const rm = state.advanced.riskManagement
      const p = action.payload
      return {
        ...state,
        advanced: {
          ...state.advanced,
          riskManagement: {
            stopLoss: { ...rm.stopLoss, ...(p.stopLoss || {}) },
            takeProfit: { ...rm.takeProfit, ...(p.takeProfit || {}) },
            trailingStop: { ...rm.trailingStop, ...(p.trailingStop || {}) },
            ...(p.enableShortSelling !== undefined
              ? { enableShortSelling: p.enableShortSelling }
              : {}),
          },
        },
      }
    }

    case ACTIONS.SET_ENABLE_SHORT_SELLING:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          enableShortSelling: action.payload,
        },
      }

    case ACTIONS.SET_MAX_POSITIONS:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          maxPositions: { ...state.advanced.maxPositions, ...action.payload },
        },
      }

    case ACTIONS.SET_REBALANCING:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          rebalancing: { ...state.advanced.rebalancing, ...action.payload },
        },
      }

    case ACTIONS.SET_COMPARISON:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          comparison: { ...state.advanced.comparison, ...action.payload },
        },
      }

    case ACTIONS.SET_ORDER_TYPE:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          orderType: { ...state.advanced.orderType, ...action.payload },
        },
      }

    case ACTIONS.SET_TRANSACTION_COSTS:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          transactionCosts: { ...state.advanced.transactionCosts, ...action.payload },
        },
      }

    // Analysis results
    case ACTIONS.SET_EXTENDED_METRICS:
      return {
        ...state,
        analytics: { ...state.analytics, extendedMetrics: action.payload },
      }

    case ACTIONS.SET_REGIME_ANALYSIS:
      return {
        ...state,
        analytics: { ...state.analytics, regimeAnalysis: action.payload },
      }

    case ACTIONS.SET_FACTOR_ANALYSIS:
      return {
        ...state,
        analytics: { ...state.analytics, factorAnalysis: action.payload },
      }

    case ACTIONS.SET_RISK_PARITY_ANALYSIS:
      return {
        ...state,
        analytics: { ...state.analytics, riskParityAnalysis: action.payload },
      }

    case ACTIONS.SET_EFFICIENT_FRONTIER:
      return {
        ...state,
        analytics: { ...state.analytics, efficientFrontier: action.payload },
      }

    case ACTIONS.SET_BLACK_LITTERMAN_ANALYSIS:
      return {
        ...state,
        analytics: { ...state.analytics, blackLittermanAnalysis: action.payload },
      }

    case ACTIONS.SET_BLACK_LITTERMAN_VIEWS:
      return {
        ...state,
        analytics: { ...state.analytics, blackLittermanViews: action.payload },
      }

    case ACTIONS.SET_BLACK_LITTERMAN_DELTA:
      return {
        ...state,
        analytics: { ...state.analytics, blackLittermanDelta: action.payload },
      }

    case ACTIONS.SET_BLACK_LITTERMAN_TAU:
      return {
        ...state,
        analytics: { ...state.analytics, blackLittermanTau: action.payload },
      }

    case ACTIONS.SET_DATA_QUALITY:
      return {
        ...state,
        analytics: { ...state.analytics, dataQuality: action.payload },
      }

    case ACTIONS.SET_PORTFOLIO_ANALYSIS:
      return {
        ...state,
        analytics: { ...state.analytics, portfolioAnalysis: action.payload },
      }

    case ACTIONS.SET_ROLLING_METRICS:
      return {
        ...state,
        analytics: { ...state.analytics, rollingMetrics: action.payload },
      }

    case ACTIONS.SET_VALIDATION_RESULTS:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          walkForward: { ...state.advanced.walkForward, results: action.payload },
        },
      }

    case ACTIONS.SET_BENCHMARK_RESULTS:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          benchmark: { ...state.advanced.benchmark, results: action.payload },
        },
      }

    case ACTIONS.SET_MONTE_CARLO_RESULTS:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          monteCarlo: { ...state.advanced.monteCarlo, results: action.payload, isRunning: false },
        },
      }

    case ACTIONS.SET_OPTIMIZATION_RESULTS:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          optimization: {
            ...state.advanced.optimization,
            results: action.payload,
            isRunning: false,
          },
        },
      }

    case ACTIONS.SET_COMPARISON_RESULTS:
      return {
        ...state,
        advanced: {
          ...state.advanced,
          comparison: { ...state.advanced.comparison, results: action.payload },
        },
      }

    // UI State
    case ACTIONS.SET_SHOW_EXPORT_MENU:
      return {
        ...state,
        ui: { ...state.ui, showExportMenu: action.payload },
      }

    case ACTIONS.SET_CANDLESTICK_CHART:
      return {
        ...state,
        ui: {
          ...state.ui,
          showCandlestickChart: action.payload.show ?? state.ui.showCandlestickChart,
          selectedPriceChartSymbol: action.payload.symbol ?? state.ui.selectedPriceChartSymbol,
        },
      }

    case ACTIONS.SET_CUSTOM_STRATEGIES:
      return {
        ...state,
        ui: { ...state.ui, customStrategies: action.payload },
      }

    case ACTIONS.SET_STRATEGY_DEFINITION:
      return {
        ...state,
        ui: { ...state.ui, currentStrategyDefinition: action.payload },
      }

    case ACTIONS.SET_SECTOR_FILTER:
      return {
        ...state,
        ui: { ...state.ui, sectorFilter: action.payload },
      }

    case ACTIONS.SET_ROLLING_METRIC_TYPE:
      return {
        ...state,
        analytics: { ...state.analytics, selectedRollingMetric: action.payload },
      }

    // Bulk updates
    case ACTIONS.UPDATE_CONFIG:
      return {
        ...state,
        config: { ...state.config, ...action.payload },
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

  // Memoized action creators — dispatch is stable from useReducer, so this
  // object is created once and never changes reference.  Individual useCallback
  // wrappers are unnecessary because useMemo already guarantees stability.
  const dispatchActions = useMemo(
    () => ({
      // Config
      setAssetClass: value => dispatch({ type: ACTIONS.SET_ASSET_CLASS, payload: value }),
      setSelectedSymbols: value => dispatch({ type: ACTIONS.SET_SELECTED_SYMBOLS, payload: value }),
      toggleSymbol: symbol => dispatch({ type: ACTIONS.TOGGLE_SYMBOL, payload: symbol }),
      setStrategy: value => dispatch({ type: ACTIONS.SET_STRATEGY, payload: value }),
      setDateRange: (startDate, endDate) =>
        dispatch({ type: ACTIONS.SET_DATE_RANGE, payload: { startDate, endDate } }),
      setStartDate: startDate => dispatch({ type: ACTIONS.SET_DATE_RANGE, payload: { startDate } }),
      setEndDate: endDate => dispatch({ type: ACTIONS.SET_DATE_RANGE, payload: { endDate } }),
      setCapital: value => dispatch({ type: ACTIONS.SET_CAPITAL, payload: value }),
      setCommission: value => dispatch({ type: ACTIONS.SET_COMMISSION, payload: value }),

      // Results
      setResults: data => dispatch({ type: ACTIONS.SET_RESULTS, payload: { data } }),
      setRawResults: raw => dispatch({ type: ACTIONS.SET_RAW_RESULTS, payload: raw }),
      clearResults: () => dispatch({ type: ACTIONS.CLEAR_RESULTS }),
      setRunning: value => dispatch({ type: ACTIONS.SET_RUNNING, payload: value }),
      setIsRunning: value => dispatch({ type: ACTIONS.SET_RUNNING, payload: value }),
      setProgress: value => dispatch({ type: ACTIONS.SET_PROGRESS, payload: value }),
      setError: error => dispatch({ type: ACTIONS.SET_ERROR, payload: error }),
      setResultsTab: tab => dispatch({ type: ACTIONS.SET_RESULTS_TAB, payload: tab }),
      setAbortController: controller =>
        dispatch({ type: ACTIONS.SET_ABORT_CONTROLLER, payload: controller }),
      captureRunConfig: () => dispatch({ type: ACTIONS.CAPTURE_RUN_CONFIG }),

      // Advanced
      toggleAdvanced: () => dispatch({ type: ACTIONS.TOGGLE_ADVANCED }),
      toggleStrategyBuilder: () => dispatch({ type: ACTIONS.TOGGLE_STRATEGY_BUILDER }),
      setShowAdvanced: value => dispatch({ type: ACTIONS.SET_SHOW_ADVANCED, payload: value }),
      setShowStrategyBuilder: value =>
        dispatch({ type: ACTIONS.SET_SHOW_STRATEGY_BUILDER, payload: value }),
      setWalkForward: value => dispatch({ type: ACTIONS.SET_WALK_FORWARD, payload: value }),
      setBenchmark: value => dispatch({ type: ACTIONS.SET_BENCHMARK, payload: value }),
      setPositionSizing: value => dispatch({ type: ACTIONS.SET_POSITION_SIZING, payload: value }),
      setSlippage: value => dispatch({ type: ACTIONS.SET_SLIPPAGE, payload: value }),
      setMonteCarlo: value => dispatch({ type: ACTIONS.SET_MONTE_CARLO, payload: value }),
      setOptimization: value => dispatch({ type: ACTIONS.SET_OPTIMIZATION, payload: value }),
      setParamRanges: ranges =>
        dispatch({ type: ACTIONS.SET_OPTIMIZATION, payload: { paramRanges: ranges } }),
      setIsRunningOptimization: value =>
        dispatch({ type: ACTIONS.SET_OPTIMIZATION, payload: { isRunning: value } }),
      setIsRunningMonteCarlo: value =>
        dispatch({ type: ACTIONS.SET_MONTE_CARLO, payload: { isRunning: value } }),
      setRiskManagement: value => dispatch({ type: ACTIONS.SET_RISK_MANAGEMENT, payload: value }),
      setOrderType: value => dispatch({ type: ACTIONS.SET_ORDER_TYPE, payload: value }),
      setTransactionCosts: value =>
        dispatch({ type: ACTIONS.SET_TRANSACTION_COSTS, payload: value }),

      // Analytics
      setExtendedMetrics: value => dispatch({ type: ACTIONS.SET_EXTENDED_METRICS, payload: value }),
      setRegimeAnalysis: value => dispatch({ type: ACTIONS.SET_REGIME_ANALYSIS, payload: value }),
      setFactorAnalysis: value => dispatch({ type: ACTIONS.SET_FACTOR_ANALYSIS, payload: value }),
      setDataQuality: value => dispatch({ type: ACTIONS.SET_DATA_QUALITY, payload: value }),
      setPortfolioAnalysis: value =>
        dispatch({ type: ACTIONS.SET_PORTFOLIO_ANALYSIS, payload: value }),
      setRollingMetrics: value => dispatch({ type: ACTIONS.SET_ROLLING_METRICS, payload: value }),
      setValidationResults: value =>
        dispatch({ type: ACTIONS.SET_VALIDATION_RESULTS, payload: value }),
      setBenchmarkResults: value =>
        dispatch({ type: ACTIONS.SET_BENCHMARK_RESULTS, payload: value }),
      setMonteCarloResults: value =>
        dispatch({ type: ACTIONS.SET_MONTE_CARLO_RESULTS, payload: value }),
      setOptimizationResults: value =>
        dispatch({ type: ACTIONS.SET_OPTIMIZATION_RESULTS, payload: value }),
      setComparisonResults: value =>
        dispatch({ type: ACTIONS.SET_COMPARISON_RESULTS, payload: value }),
      setRiskParityAnalysis: value =>
        dispatch({ type: ACTIONS.SET_RISK_PARITY_ANALYSIS, payload: value }),
      setEfficientFrontier: value =>
        dispatch({ type: ACTIONS.SET_EFFICIENT_FRONTIER, payload: value }),
      setBlackLittermanAnalysis: value =>
        dispatch({ type: ACTIONS.SET_BLACK_LITTERMAN_ANALYSIS, payload: value }),
      setBlackLittermanViews: value =>
        dispatch({ type: ACTIONS.SET_BLACK_LITTERMAN_VIEWS, payload: value }),
      setBlackLittermanDelta: value =>
        dispatch({ type: ACTIONS.SET_BLACK_LITTERMAN_DELTA, payload: value }),
      setBlackLittermanTau: value =>
        dispatch({ type: ACTIONS.SET_BLACK_LITTERMAN_TAU, payload: value }),

      // UI
      setShowExportMenu: value => dispatch({ type: ACTIONS.SET_SHOW_EXPORT_MENU, payload: value }),
      setCandlestickChart: (show, symbol) =>
        dispatch({ type: ACTIONS.SET_CANDLESTICK_CHART, payload: { show, symbol } }),
      setSelectedPriceChartSymbol: symbol =>
        dispatch({ type: ACTIONS.SET_CANDLESTICK_CHART, payload: { symbol } }),
      setCustomStrategies: value =>
        dispatch({ type: ACTIONS.SET_CUSTOM_STRATEGIES, payload: value }),
      setStrategyDefinition: value =>
        dispatch({ type: ACTIONS.SET_STRATEGY_DEFINITION, payload: value }),
      setSectorFilter: value => dispatch({ type: ACTIONS.SET_SECTOR_FILTER, payload: value }),
      setRollingMetricType: value =>
        dispatch({ type: ACTIONS.SET_ROLLING_METRIC_TYPE, payload: value }),

      // Granular setters for BacktestConfig.jsx Advanced Settings
      setTransactionCostModel: value =>
        dispatch({ type: ACTIONS.SET_TRANSACTION_COSTS, payload: { model: value } }),
      setSlippagePercent: value =>
        dispatch({ type: ACTIONS.SET_SLIPPAGE, payload: { percent: value } }),
      setBidAskSpread: value =>
        dispatch({ type: ACTIONS.SET_TRANSACTION_COSTS, payload: { bidAskSpread: value } }),
      setMarketImpactCoeff: value =>
        dispatch({ type: ACTIONS.SET_TRANSACTION_COSTS, payload: { marketImpactCoeff: value } }),
      setEnablePartialFills: value =>
        dispatch({ type: ACTIONS.SET_TRANSACTION_COSTS, payload: { enablePartialFills: value } }),

      // Position Sizing
      setPositionSizingMethod: value =>
        dispatch({ type: ACTIONS.SET_POSITION_SIZING, payload: { method: value } }),
      setPositionSizingPercent: value =>
        dispatch({ type: ACTIONS.SET_POSITION_SIZING, payload: { percent: value } }),
      setRiskPerTrade: value =>
        dispatch({ type: ACTIONS.SET_POSITION_SIZING, payload: { riskPerTrade: value } }),

      // Risk Management
      setEnableStopLoss: value =>
        dispatch({ type: ACTIONS.SET_RISK_MANAGEMENT, payload: { stopLoss: { enabled: value } } }),
      setStopLossPercent: value =>
        dispatch({ type: ACTIONS.SET_RISK_MANAGEMENT, payload: { stopLoss: { percent: value } } }),
      setStopLossType: value =>
        dispatch({ type: ACTIONS.SET_RISK_MANAGEMENT, payload: { stopLoss: { type: value } } }),
      setEnableTakeProfit: value =>
        dispatch({
          type: ACTIONS.SET_RISK_MANAGEMENT,
          payload: { takeProfit: { enabled: value } },
        }),
      setTakeProfitPercent: value =>
        dispatch({
          type: ACTIONS.SET_RISK_MANAGEMENT,
          payload: { takeProfit: { percent: value } },
        }),
      setEnableTrailingStop: value =>
        dispatch({
          type: ACTIONS.SET_RISK_MANAGEMENT,
          payload: { trailingStop: { enabled: value } },
        }),
      setTrailingStopPercent: value =>
        dispatch({
          type: ACTIONS.SET_RISK_MANAGEMENT,
          payload: { trailingStop: { percent: value } },
        }),
      setEnableShortSelling: value =>
        dispatch({ type: ACTIONS.SET_ENABLE_SHORT_SELLING, payload: value }),

      // Order Type
      setLimitOffsetPercent: value =>
        dispatch({ type: ACTIONS.SET_ORDER_TYPE, payload: { limitOffsetPercent: value } }),
      setStopTriggerPercent: value =>
        dispatch({ type: ACTIONS.SET_ORDER_TYPE, payload: { stopTriggerPercent: value } }),

      // Max Positions
      setEnableMaxPositions: value =>
        dispatch({ type: ACTIONS.SET_MAX_POSITIONS, payload: { enabled: value } }),
      setMaxOpenPositions: value =>
        dispatch({ type: ACTIONS.SET_MAX_POSITIONS, payload: { max: value } }),

      // Rebalancing
      setEnableRebalancing: value =>
        dispatch({ type: ACTIONS.SET_REBALANCING, payload: { enabled: value } }),
      setRebalanceFrequency: value =>
        dispatch({ type: ACTIONS.SET_REBALANCING, payload: { frequency: value } }),
      setRebalanceThreshold: value =>
        dispatch({ type: ACTIONS.SET_REBALANCING, payload: { threshold: value } }),

      // Comparison
      setEnableComparison: value =>
        dispatch({ type: ACTIONS.SET_COMPARISON, payload: { enabled: value } }),
      setComparisonStrategies: value =>
        dispatch({ type: ACTIONS.SET_COMPARISON, payload: { strategies: value } }),

      // Feature toggles (convenience aliases)
      setEnableBenchmark: value =>
        dispatch({ type: ACTIONS.SET_BENCHMARK, payload: { enabled: value } }),
      setEnableWalkForward: value =>
        dispatch({ type: ACTIONS.SET_WALK_FORWARD, payload: { enabled: value } }),
      setInSampleRatio: value =>
        dispatch({ type: ACTIONS.SET_WALK_FORWARD, payload: { inSampleRatio: value } }),
      setEnableMonteCarlo: value =>
        dispatch({ type: ACTIONS.SET_MONTE_CARLO, payload: { enabled: value } }),
      setMonteCarloSimulations: value =>
        dispatch({ type: ACTIONS.SET_MONTE_CARLO, payload: { simulations: value } }),
      setEnableOptimization: value =>
        dispatch({ type: ACTIONS.SET_OPTIMIZATION, payload: { enabled: value } }),
      setOptimizationObjective: value =>
        dispatch({ type: ACTIONS.SET_OPTIMIZATION, payload: { objective: value } }),

      // Bulk
      updateConfig: config => dispatch({ type: ACTIONS.UPDATE_CONFIG, payload: config }),
      resetState: () => dispatch({ type: ACTIONS.RESET_STATE }),
    }),
    [dispatch]
  )

  // cancelBacktest reads state so it must be a separate useCallback
  const cancelBacktest = useCallback(() => {
    if (state.results.abortController) {
      state.results.abortController.abort()
      dispatch({ type: ACTIONS.SET_ABORT_CONTROLLER, payload: null })
      dispatch({ type: ACTIONS.SET_RUNNING, payload: false })
      dispatch({ type: ACTIONS.SET_PROGRESS, payload: { message: 'Cancelled', progress: 0 } })
    }
  }, [state.results.abortController])

  // Combine stable dispatch actions with state-dependent cancelBacktest
  const actions = useMemo(
    () => ({
      ...dispatchActions,
      cancelBacktest,
    }),
    [dispatchActions, cancelBacktest]
  )

  // Memoized flattened state — only recomputes when state changes (i.e. after
  // a dispatch), not on unrelated parent re-renders.
  const flattenedState = useMemo(
    () => ({
      // Escape hatch for components needing full nested structure
      _rawState: state,

      // Config shortcuts
      assetClass: state.config.assetClass,
      selectedSymbols: state.config.selectedSymbols,
      strategy: state.config.strategy,
      startDate: state.config.startDate,
      endDate: state.config.endDate,
      capital: state.config.capital,
      commission: state.config.commission,

      // Results shortcuts
      results: state.results.data,
      rawResults: state.results.raw,
      isRunning: state.results.isRunning,
      progress: state.results.progress,
      error: state.results.error,
      resultsTab: state.results.activeTab,
      lastRunConfig: state.results.lastRunConfig,

      // Advanced shortcuts — walk-forward, benchmark, monte carlo, optimization
      enableWalkForward: state.advanced.walkForward.enabled,
      inSampleRatio: state.advanced.walkForward.inSampleRatio,
      validationResults: state.advanced.walkForward.results,
      enableBenchmark: state.advanced.benchmark.enabled,
      benchmark: state.advanced.benchmark.symbol,
      benchmarkResults: state.advanced.benchmark.results,
      enableMonteCarlo: state.advanced.monteCarlo.enabled,
      monteCarloSimulations: state.advanced.monteCarlo.simulations,
      monteCarloResults: state.advanced.monteCarlo.results,
      enableOptimization: state.advanced.optimization.enabled,
      paramRanges: state.advanced.optimization.paramRanges,
      optimizationObjective: state.advanced.optimization.objective,
      optimizationResults: state.advanced.optimization.results,
      enableShortSelling: state.advanced.enableShortSelling,

      // Advanced shortcuts — transaction costs
      transactionCostModel: state.advanced.transactionCosts.model,
      bidAskSpread: state.advanced.transactionCosts.bidAskSpread,
      marketImpactCoeff: state.advanced.transactionCosts.marketImpactCoeff,
      enablePartialFills: state.advanced.transactionCosts.enablePartialFills,

      // Advanced shortcuts — slippage
      slippagePercent: state.advanced.slippage.percent,

      // Advanced shortcuts — position sizing
      positionSizingMethod: state.advanced.positionSizing.method,
      positionSizingPercent: state.advanced.positionSizing.percent,
      riskPerTrade: state.advanced.positionSizing.riskPerTrade,

      // Advanced shortcuts — risk management
      enableStopLoss: state.advanced.riskManagement.stopLoss.enabled,
      stopLossPercent: state.advanced.riskManagement.stopLoss.percent,
      stopLossType: state.advanced.riskManagement.stopLoss.type,
      enableTakeProfit: state.advanced.riskManagement.takeProfit.enabled,
      takeProfitPercent: state.advanced.riskManagement.takeProfit.percent,
      enableTrailingStop: state.advanced.riskManagement.trailingStop.enabled,
      trailingStopPercent: state.advanced.riskManagement.trailingStop.percent,

      // Advanced shortcuts — order type
      orderType: state.advanced.orderType.type,
      limitOffsetPercent: state.advanced.orderType.limitOffsetPercent,
      stopTriggerPercent: state.advanced.orderType.stopTriggerPercent,

      // Advanced shortcuts — max positions
      enableMaxPositions: state.advanced.maxPositions.enabled,
      maxOpenPositions: state.advanced.maxPositions.max,

      // Advanced shortcuts — rebalancing
      enableRebalancing: state.advanced.rebalancing.enabled,
      rebalanceFrequency: state.advanced.rebalancing.frequency,
      rebalanceThreshold: state.advanced.rebalancing.threshold,

      // Advanced shortcuts — comparison
      enableComparison: state.advanced.comparison.enabled,
      comparisonStrategies: state.advanced.comparison.strategies,
      comparisonResults: state.advanced.comparison.results,

      // UI shortcuts
      showExportMenu: state.ui.showExportMenu,
      showAdvanced: state.advanced.showAdvanced,
      showStrategyBuilder: state.advanced.showStrategyBuilder,
      customStrategies: state.ui.customStrategies,
      showCandlestickChart: state.ui.showCandlestickChart,
      selectedPriceChartSymbol: state.ui.selectedPriceChartSymbol,
      sectorFilter: state.ui.sectorFilter,
      currentStrategyDefinition: state.ui.currentStrategyDefinition,

      // Analytics shortcuts
      extendedMetrics: state.analytics.extendedMetrics,
      regimeAnalysis: state.analytics.regimeAnalysis,
      factorAnalysis: state.analytics.factorAnalysis,
      riskParityAnalysis: state.analytics.riskParityAnalysis,
      efficientFrontier: state.analytics.efficientFrontier,
      blackLittermanAnalysis: state.analytics.blackLittermanAnalysis,
      blackLittermanViews: state.analytics.blackLittermanViews,
      blackLittermanDelta: state.analytics.blackLittermanDelta,
      blackLittermanTau: state.analytics.blackLittermanTau,
      dataQuality: state.analytics.dataQuality,
      portfolioAnalysis: state.analytics.portfolioAnalysis,
      rollingMetrics: state.analytics.rollingMetrics,
      selectedRollingMetric: state.analytics.selectedRollingMetric,
    }),
    [state]
  )

  return { state: flattenedState, dispatch, actions }
}

export default useBacktestState
