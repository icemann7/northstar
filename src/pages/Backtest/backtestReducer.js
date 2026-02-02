/**
 * Backtest State Reducer
 *
 * Organizes the 70+ useState calls from Backtest.jsx into logical state groups
 * with a single unified reducer for better maintainability.
 */

import { POSITION_SIZING_METHODS } from '../../services/backtest/positionSizing'
import { OPTIMIZATION_OBJECTIVES } from '../../services/backtest/optimizer'

// Action Types
export const ACTIONS = {
  // Config Actions
  SET_ASSET_CLASS: 'SET_ASSET_CLASS',
  SET_SELECTED_SYMBOLS: 'SET_SELECTED_SYMBOLS',
  TOGGLE_SYMBOL: 'TOGGLE_SYMBOL',
  SET_STRATEGY: 'SET_STRATEGY',
  SET_START_DATE: 'SET_START_DATE',
  SET_END_DATE: 'SET_END_DATE',
  SET_CAPITAL: 'SET_CAPITAL',
  SET_COMMISSION: 'SET_COMMISSION',

  // Position Sizing Actions
  SET_POSITION_SIZING_METHOD: 'SET_POSITION_SIZING_METHOD',
  SET_POSITION_SIZING_PERCENT: 'SET_POSITION_SIZING_PERCENT',
  SET_RISK_PER_TRADE: 'SET_RISK_PER_TRADE',

  // Transaction Cost Actions
  SET_SLIPPAGE_PERCENT: 'SET_SLIPPAGE_PERCENT',
  SET_SLIPPAGE_MODEL: 'SET_SLIPPAGE_MODEL',
  SET_TRANSACTION_COST_MODEL: 'SET_TRANSACTION_COST_MODEL',
  SET_BID_ASK_SPREAD: 'SET_BID_ASK_SPREAD',
  SET_MARKET_IMPACT_COEFF: 'SET_MARKET_IMPACT_COEFF',
  SET_ENABLE_PARTIAL_FILLS: 'SET_ENABLE_PARTIAL_FILLS',

  // Risk Management Actions
  SET_ENABLE_STOP_LOSS: 'SET_ENABLE_STOP_LOSS',
  SET_STOP_LOSS_PERCENT: 'SET_STOP_LOSS_PERCENT',
  SET_STOP_LOSS_TYPE: 'SET_STOP_LOSS_TYPE',
  SET_ENABLE_TAKE_PROFIT: 'SET_ENABLE_TAKE_PROFIT',
  SET_TAKE_PROFIT_PERCENT: 'SET_TAKE_PROFIT_PERCENT',
  SET_ENABLE_TRAILING_STOP: 'SET_ENABLE_TRAILING_STOP',
  SET_TRAILING_STOP_PERCENT: 'SET_TRAILING_STOP_PERCENT',
  SET_ENABLE_SHORT_SELLING: 'SET_ENABLE_SHORT_SELLING',

  // Order Type Actions
  SET_ORDER_TYPE: 'SET_ORDER_TYPE',
  SET_LIMIT_OFFSET_PERCENT: 'SET_LIMIT_OFFSET_PERCENT',
  SET_STOP_TRIGGER_PERCENT: 'SET_STOP_TRIGGER_PERCENT',

  // Position Limits Actions
  SET_MAX_OPEN_POSITIONS: 'SET_MAX_OPEN_POSITIONS',
  SET_ENABLE_MAX_POSITIONS: 'SET_ENABLE_MAX_POSITIONS',

  // Rebalancing Actions
  SET_ENABLE_REBALANCING: 'SET_ENABLE_REBALANCING',
  SET_REBALANCE_FREQUENCY: 'SET_REBALANCE_FREQUENCY',
  SET_REBALANCE_THRESHOLD: 'SET_REBALANCE_THRESHOLD',

  // Feature Toggle Actions
  SET_ENABLE_WALK_FORWARD: 'SET_ENABLE_WALK_FORWARD',
  SET_IN_SAMPLE_RATIO: 'SET_IN_SAMPLE_RATIO',
  SET_ENABLE_BENCHMARK: 'SET_ENABLE_BENCHMARK',
  SET_BENCHMARK: 'SET_BENCHMARK',
  SET_ENABLE_MONTE_CARLO: 'SET_ENABLE_MONTE_CARLO',
  SET_MONTE_CARLO_SIMULATIONS: 'SET_MONTE_CARLO_SIMULATIONS',
  SET_ENABLE_OPTIMIZATION: 'SET_ENABLE_OPTIMIZATION',
  SET_OPTIMIZATION_OBJECTIVE: 'SET_OPTIMIZATION_OBJECTIVE',
  SET_PARAM_RANGES: 'SET_PARAM_RANGES',
  SET_ENABLE_COMPARISON: 'SET_ENABLE_COMPARISON',
  SET_COMPARISON_STRATEGIES: 'SET_COMPARISON_STRATEGIES',

  // Filter Actions
  SET_SECTOR_FILTER: 'SET_SECTOR_FILTER',

  // Results Actions
  SET_RESULTS: 'SET_RESULTS',
  SET_RAW_RESULTS: 'SET_RAW_RESULTS',
  SET_VALIDATION_RESULTS: 'SET_VALIDATION_RESULTS',
  SET_BENCHMARK_RESULTS: 'SET_BENCHMARK_RESULTS',
  SET_MONTE_CARLO_RESULTS: 'SET_MONTE_CARLO_RESULTS',
  SET_OPTIMIZATION_RESULTS: 'SET_OPTIMIZATION_RESULTS',
  SET_COMPARISON_RESULTS: 'SET_COMPARISON_RESULTS',
  SET_EXTENDED_METRICS: 'SET_EXTENDED_METRICS',
  SET_REGIME_ANALYSIS: 'SET_REGIME_ANALYSIS',
  SET_DATA_QUALITY: 'SET_DATA_QUALITY',
  SET_PORTFOLIO_ANALYSIS: 'SET_PORTFOLIO_ANALYSIS',
  SET_ROLLING_METRICS: 'SET_ROLLING_METRICS',
  CLEAR_ALL_RESULTS: 'CLEAR_ALL_RESULTS',

  // UI State Actions
  SET_IS_RUNNING: 'SET_IS_RUNNING',
  SET_IS_RUNNING_MONTE_CARLO: 'SET_IS_RUNNING_MONTE_CARLO',
  SET_IS_RUNNING_OPTIMIZATION: 'SET_IS_RUNNING_OPTIMIZATION',
  SET_PROGRESS: 'SET_PROGRESS',
  SET_ERROR: 'SET_ERROR',
  SET_RESULTS_TAB: 'SET_RESULTS_TAB',
  SET_SHOW_ADVANCED: 'SET_SHOW_ADVANCED',
  SET_SHOW_STRATEGY_BUILDER: 'SET_SHOW_STRATEGY_BUILDER',
  SET_SHOW_EXPORT_MENU: 'SET_SHOW_EXPORT_MENU',
  SET_SHOW_CANDLESTICK_CHART: 'SET_SHOW_CANDLESTICK_CHART',
  SET_SELECTED_PRICE_CHART_SYMBOL: 'SET_SELECTED_PRICE_CHART_SYMBOL',
  SET_SELECTED_ROLLING_METRIC: 'SET_SELECTED_ROLLING_METRIC',

  // Strategy Actions
  SET_CUSTOM_STRATEGIES: 'SET_CUSTOM_STRATEGIES',
  SET_CURRENT_STRATEGY_DEFINITION: 'SET_CURRENT_STRATEGY_DEFINITION',

  // Bulk Actions
  RESET_CONFIG: 'RESET_CONFIG',
  UPDATE_CONFIG: 'UPDATE_CONFIG',
  UPDATE_RISK_MANAGEMENT: 'UPDATE_RISK_MANAGEMENT',
  UPDATE_FEATURES: 'UPDATE_FEATURES',
}

// Initial State
export const initialState = {
  // Basic Configuration
  config: {
    assetClass: 'stocks',
    selectedSymbols: ['AAPL', 'MSFT'],
    strategy: 'rsi_momentum',
    startDate: '2023-01-01',
    endDate: '2024-01-01',
    capital: '10000',
    commission: '0.001',
  },

  // Position Sizing
  positionSizing: {
    method: POSITION_SIZING_METHODS.FIXED_PERCENT,
    percent: '95',
    riskPerTrade: '2',
  },

  // Transaction Costs
  transactionCosts: {
    slippagePercent: '0.1',
    slippageModel: 'percentage',
    model: 'percentage',
    bidAskSpread: '10',
    marketImpactCoeff: '0.1',
    enablePartialFills: false,
  },

  // Risk Management
  riskManagement: {
    enableStopLoss: false,
    stopLossPercent: '5',
    stopLossType: 'percent',
    enableTakeProfit: false,
    takeProfitPercent: '10',
    enableTrailingStop: false,
    trailingStopPercent: '5',
    enableShortSelling: false,
  },

  // Order Settings
  orderSettings: {
    orderType: 'market',
    limitOffsetPercent: '0.5',
    stopTriggerPercent: '1',
    maxOpenPositions: '5',
    enableMaxPositions: false,
  },

  // Rebalancing
  rebalancing: {
    enabled: false,
    frequency: 'monthly',
    threshold: '5',
  },

  // Feature Flags
  features: {
    enableWalkForward: false,
    inSampleRatio: 0.7,
    enableBenchmark: false,
    benchmark: 'SPY',
    enableMonteCarlo: false,
    monteCarloSimulations: '1000',
    enableOptimization: false,
    optimizationObjective: OPTIMIZATION_OBJECTIVES.SHARPE_RATIO,
    paramRanges: {},
    enableComparison: false,
    comparisonStrategies: ['rsi_momentum', 'ma_crossover'],
  },

  // Filters
  filters: {
    sectorFilter: 'all',
  },

  // Results
  results: {
    main: null,
    raw: null,
    validation: null,
    benchmark: null,
    monteCarlo: null,
    optimization: null,
    comparison: null,
    extendedMetrics: null,
    regimeAnalysis: null,
    dataQuality: null,
    portfolioAnalysis: null,
    rollingMetrics: null,
  },

  // UI State
  ui: {
    isRunning: false,
    isRunningMonteCarlo: false,
    isRunningOptimization: false,
    progress: { message: '', progress: 0 },
    error: null,
    resultsTab: 'performance',
    showAdvanced: false,
    showStrategyBuilder: false,
    showExportMenu: false,
    showCandlestickChart: true,
    selectedPriceChartSymbol: null,
    selectedRollingMetric: 'rollingSharpe',
  },

  // Strategies
  strategies: {
    custom: [],
    currentDefinition: null,
  },
}

// Helper to create a new state with nested updates
const updateNested = (state, path, value) => {
  const keys = path.split('.')
  if (keys.length === 1) {
    return { ...state, [keys[0]]: value }
  }
  const [first, ...rest] = keys
  return {
    ...state,
    [first]: updateNested(state[first], rest.join('.'), value),
  }
}

// Reducer Function
export function backtestReducer(state, action) {
  switch (action.type) {
    // Config Actions
    case ACTIONS.SET_ASSET_CLASS:
      return {
        ...state,
        config: {
          ...state.config,
          assetClass: action.payload,
          selectedSymbols: action.payload === 'stocks' ? ['AAPL', 'MSFT'] : ['bitcoin', 'ethereum'],
        },
      }

    case ACTIONS.SET_SELECTED_SYMBOLS:
      return updateNested(state, 'config.selectedSymbols', action.payload)

    case ACTIONS.TOGGLE_SYMBOL: {
      const symbol = action.payload
      const current = state.config.selectedSymbols
      const newSymbols = current.includes(symbol)
        ? current.filter(s => s !== symbol)
        : [...current, symbol]
      return updateNested(state, 'config.selectedSymbols', newSymbols)
    }

    case ACTIONS.SET_STRATEGY:
      return updateNested(state, 'config.strategy', action.payload)

    case ACTIONS.SET_START_DATE:
      return updateNested(state, 'config.startDate', action.payload)

    case ACTIONS.SET_END_DATE:
      return updateNested(state, 'config.endDate', action.payload)

    case ACTIONS.SET_CAPITAL:
      return updateNested(state, 'config.capital', action.payload)

    case ACTIONS.SET_COMMISSION:
      return updateNested(state, 'config.commission', action.payload)

    // Position Sizing Actions
    case ACTIONS.SET_POSITION_SIZING_METHOD:
      return updateNested(state, 'positionSizing.method', action.payload)

    case ACTIONS.SET_POSITION_SIZING_PERCENT:
      return updateNested(state, 'positionSizing.percent', action.payload)

    case ACTIONS.SET_RISK_PER_TRADE:
      return updateNested(state, 'positionSizing.riskPerTrade', action.payload)

    // Transaction Cost Actions
    case ACTIONS.SET_SLIPPAGE_PERCENT:
      return updateNested(state, 'transactionCosts.slippagePercent', action.payload)

    case ACTIONS.SET_SLIPPAGE_MODEL:
      return updateNested(state, 'transactionCosts.slippageModel', action.payload)

    case ACTIONS.SET_TRANSACTION_COST_MODEL:
      return updateNested(state, 'transactionCosts.model', action.payload)

    case ACTIONS.SET_BID_ASK_SPREAD:
      return updateNested(state, 'transactionCosts.bidAskSpread', action.payload)

    case ACTIONS.SET_MARKET_IMPACT_COEFF:
      return updateNested(state, 'transactionCosts.marketImpactCoeff', action.payload)

    case ACTIONS.SET_ENABLE_PARTIAL_FILLS:
      return updateNested(state, 'transactionCosts.enablePartialFills', action.payload)

    // Risk Management Actions
    case ACTIONS.SET_ENABLE_STOP_LOSS:
      return updateNested(state, 'riskManagement.enableStopLoss', action.payload)

    case ACTIONS.SET_STOP_LOSS_PERCENT:
      return updateNested(state, 'riskManagement.stopLossPercent', action.payload)

    case ACTIONS.SET_STOP_LOSS_TYPE:
      return updateNested(state, 'riskManagement.stopLossType', action.payload)

    case ACTIONS.SET_ENABLE_TAKE_PROFIT:
      return updateNested(state, 'riskManagement.enableTakeProfit', action.payload)

    case ACTIONS.SET_TAKE_PROFIT_PERCENT:
      return updateNested(state, 'riskManagement.takeProfitPercent', action.payload)

    case ACTIONS.SET_ENABLE_TRAILING_STOP:
      return updateNested(state, 'riskManagement.enableTrailingStop', action.payload)

    case ACTIONS.SET_TRAILING_STOP_PERCENT:
      return updateNested(state, 'riskManagement.trailingStopPercent', action.payload)

    case ACTIONS.SET_ENABLE_SHORT_SELLING:
      return updateNested(state, 'riskManagement.enableShortSelling', action.payload)

    // Order Type Actions
    case ACTIONS.SET_ORDER_TYPE:
      return updateNested(state, 'orderSettings.orderType', action.payload)

    case ACTIONS.SET_LIMIT_OFFSET_PERCENT:
      return updateNested(state, 'orderSettings.limitOffsetPercent', action.payload)

    case ACTIONS.SET_STOP_TRIGGER_PERCENT:
      return updateNested(state, 'orderSettings.stopTriggerPercent', action.payload)

    case ACTIONS.SET_MAX_OPEN_POSITIONS:
      return updateNested(state, 'orderSettings.maxOpenPositions', action.payload)

    case ACTIONS.SET_ENABLE_MAX_POSITIONS:
      return updateNested(state, 'orderSettings.enableMaxPositions', action.payload)

    // Rebalancing Actions
    case ACTIONS.SET_ENABLE_REBALANCING:
      return updateNested(state, 'rebalancing.enabled', action.payload)

    case ACTIONS.SET_REBALANCE_FREQUENCY:
      return updateNested(state, 'rebalancing.frequency', action.payload)

    case ACTIONS.SET_REBALANCE_THRESHOLD:
      return updateNested(state, 'rebalancing.threshold', action.payload)

    // Feature Toggle Actions
    case ACTIONS.SET_ENABLE_WALK_FORWARD:
      return updateNested(state, 'features.enableWalkForward', action.payload)

    case ACTIONS.SET_IN_SAMPLE_RATIO:
      return updateNested(state, 'features.inSampleRatio', action.payload)

    case ACTIONS.SET_ENABLE_BENCHMARK:
      return updateNested(state, 'features.enableBenchmark', action.payload)

    case ACTIONS.SET_BENCHMARK:
      return updateNested(state, 'features.benchmark', action.payload)

    case ACTIONS.SET_ENABLE_MONTE_CARLO:
      return updateNested(state, 'features.enableMonteCarlo', action.payload)

    case ACTIONS.SET_MONTE_CARLO_SIMULATIONS:
      return updateNested(state, 'features.monteCarloSimulations', action.payload)

    case ACTIONS.SET_ENABLE_OPTIMIZATION:
      return updateNested(state, 'features.enableOptimization', action.payload)

    case ACTIONS.SET_OPTIMIZATION_OBJECTIVE:
      return updateNested(state, 'features.optimizationObjective', action.payload)

    case ACTIONS.SET_PARAM_RANGES:
      return updateNested(state, 'features.paramRanges', action.payload)

    case ACTIONS.SET_ENABLE_COMPARISON:
      return updateNested(state, 'features.enableComparison', action.payload)

    case ACTIONS.SET_COMPARISON_STRATEGIES:
      return updateNested(state, 'features.comparisonStrategies', action.payload)

    // Filter Actions
    case ACTIONS.SET_SECTOR_FILTER:
      return updateNested(state, 'filters.sectorFilter', action.payload)

    // Results Actions
    case ACTIONS.SET_RESULTS:
      return updateNested(state, 'results.main', action.payload)

    case ACTIONS.SET_RAW_RESULTS:
      return updateNested(state, 'results.raw', action.payload)

    case ACTIONS.SET_VALIDATION_RESULTS:
      return updateNested(state, 'results.validation', action.payload)

    case ACTIONS.SET_BENCHMARK_RESULTS:
      return updateNested(state, 'results.benchmark', action.payload)

    case ACTIONS.SET_MONTE_CARLO_RESULTS:
      return updateNested(state, 'results.monteCarlo', action.payload)

    case ACTIONS.SET_OPTIMIZATION_RESULTS:
      return updateNested(state, 'results.optimization', action.payload)

    case ACTIONS.SET_COMPARISON_RESULTS:
      return updateNested(state, 'results.comparison', action.payload)

    case ACTIONS.SET_EXTENDED_METRICS:
      return updateNested(state, 'results.extendedMetrics', action.payload)

    case ACTIONS.SET_REGIME_ANALYSIS:
      return updateNested(state, 'results.regimeAnalysis', action.payload)

    case ACTIONS.SET_DATA_QUALITY:
      return updateNested(state, 'results.dataQuality', action.payload)

    case ACTIONS.SET_PORTFOLIO_ANALYSIS:
      return updateNested(state, 'results.portfolioAnalysis', action.payload)

    case ACTIONS.SET_ROLLING_METRICS:
      return updateNested(state, 'results.rollingMetrics', action.payload)

    case ACTIONS.CLEAR_ALL_RESULTS:
      return {
        ...state,
        results: {
          main: null,
          raw: null,
          validation: null,
          benchmark: null,
          monteCarlo: null,
          optimization: null,
          comparison: null,
          extendedMetrics: null,
          regimeAnalysis: null,
          dataQuality: null,
          portfolioAnalysis: null,
          rollingMetrics: null,
        },
      }

    // UI State Actions
    case ACTIONS.SET_IS_RUNNING:
      return updateNested(state, 'ui.isRunning', action.payload)

    case ACTIONS.SET_IS_RUNNING_MONTE_CARLO:
      return updateNested(state, 'ui.isRunningMonteCarlo', action.payload)

    case ACTIONS.SET_IS_RUNNING_OPTIMIZATION:
      return updateNested(state, 'ui.isRunningOptimization', action.payload)

    case ACTIONS.SET_PROGRESS:
      return updateNested(state, 'ui.progress', action.payload)

    case ACTIONS.SET_ERROR:
      return updateNested(state, 'ui.error', action.payload)

    case ACTIONS.SET_RESULTS_TAB:
      return updateNested(state, 'ui.resultsTab', action.payload)

    case ACTIONS.SET_SHOW_ADVANCED:
      return updateNested(state, 'ui.showAdvanced', action.payload)

    case ACTIONS.SET_SHOW_STRATEGY_BUILDER:
      return updateNested(state, 'ui.showStrategyBuilder', action.payload)

    case ACTIONS.SET_SHOW_EXPORT_MENU:
      return updateNested(state, 'ui.showExportMenu', action.payload)

    case ACTIONS.SET_SHOW_CANDLESTICK_CHART:
      return updateNested(state, 'ui.showCandlestickChart', action.payload)

    case ACTIONS.SET_SELECTED_PRICE_CHART_SYMBOL:
      return updateNested(state, 'ui.selectedPriceChartSymbol', action.payload)

    case ACTIONS.SET_SELECTED_ROLLING_METRIC:
      return updateNested(state, 'ui.selectedRollingMetric', action.payload)

    // Strategy Actions
    case ACTIONS.SET_CUSTOM_STRATEGIES:
      return updateNested(state, 'strategies.custom', action.payload)

    case ACTIONS.SET_CURRENT_STRATEGY_DEFINITION:
      return updateNested(state, 'strategies.currentDefinition', action.payload)

    // Bulk Actions
    case ACTIONS.RESET_CONFIG:
      return {
        ...state,
        config: {
          ...initialState.config,
          assetClass: state.config.assetClass,
          selectedSymbols:
            state.config.assetClass === 'stocks' ? ['AAPL', 'MSFT'] : ['bitcoin', 'ethereum'],
        },
        results: initialState.results,
        ui: {
          ...state.ui,
          error: null,
        },
      }

    case ACTIONS.UPDATE_CONFIG:
      return {
        ...state,
        config: { ...state.config, ...action.payload },
      }

    case ACTIONS.UPDATE_RISK_MANAGEMENT:
      return {
        ...state,
        riskManagement: { ...state.riskManagement, ...action.payload },
      }

    case ACTIONS.UPDATE_FEATURES:
      return {
        ...state,
        features: { ...state.features, ...action.payload },
      }

    default:
      console.warn(`Unknown action type: ${action.type}`)
      return state
  }
}

// Action Creators for convenience
export const actions = {
  // Config
  setAssetClass: value => ({ type: ACTIONS.SET_ASSET_CLASS, payload: value }),
  setSelectedSymbols: value => ({
    type: ACTIONS.SET_SELECTED_SYMBOLS,
    payload: value,
  }),
  toggleSymbol: symbol => ({ type: ACTIONS.TOGGLE_SYMBOL, payload: symbol }),
  setStrategy: value => ({ type: ACTIONS.SET_STRATEGY, payload: value }),
  setStartDate: value => ({ type: ACTIONS.SET_START_DATE, payload: value }),
  setEndDate: value => ({ type: ACTIONS.SET_END_DATE, payload: value }),
  setCapital: value => ({ type: ACTIONS.SET_CAPITAL, payload: value }),
  setCommission: value => ({ type: ACTIONS.SET_COMMISSION, payload: value }),

  // Position Sizing
  setPositionSizingMethod: value => ({
    type: ACTIONS.SET_POSITION_SIZING_METHOD,
    payload: value,
  }),
  setPositionSizingPercent: value => ({
    type: ACTIONS.SET_POSITION_SIZING_PERCENT,
    payload: value,
  }),
  setRiskPerTrade: value => ({
    type: ACTIONS.SET_RISK_PER_TRADE,
    payload: value,
  }),

  // Transaction Costs
  setSlippagePercent: value => ({
    type: ACTIONS.SET_SLIPPAGE_PERCENT,
    payload: value,
  }),
  setSlippageModel: value => ({
    type: ACTIONS.SET_SLIPPAGE_MODEL,
    payload: value,
  }),
  setTransactionCostModel: value => ({
    type: ACTIONS.SET_TRANSACTION_COST_MODEL,
    payload: value,
  }),
  setBidAskSpread: value => ({
    type: ACTIONS.SET_BID_ASK_SPREAD,
    payload: value,
  }),
  setMarketImpactCoeff: value => ({
    type: ACTIONS.SET_MARKET_IMPACT_COEFF,
    payload: value,
  }),
  setEnablePartialFills: value => ({
    type: ACTIONS.SET_ENABLE_PARTIAL_FILLS,
    payload: value,
  }),

  // Risk Management
  setEnableStopLoss: value => ({
    type: ACTIONS.SET_ENABLE_STOP_LOSS,
    payload: value,
  }),
  setStopLossPercent: value => ({
    type: ACTIONS.SET_STOP_LOSS_PERCENT,
    payload: value,
  }),
  setStopLossType: value => ({
    type: ACTIONS.SET_STOP_LOSS_TYPE,
    payload: value,
  }),
  setEnableTakeProfit: value => ({
    type: ACTIONS.SET_ENABLE_TAKE_PROFIT,
    payload: value,
  }),
  setTakeProfitPercent: value => ({
    type: ACTIONS.SET_TAKE_PROFIT_PERCENT,
    payload: value,
  }),
  setEnableTrailingStop: value => ({
    type: ACTIONS.SET_ENABLE_TRAILING_STOP,
    payload: value,
  }),
  setTrailingStopPercent: value => ({
    type: ACTIONS.SET_TRAILING_STOP_PERCENT,
    payload: value,
  }),
  setEnableShortSelling: value => ({
    type: ACTIONS.SET_ENABLE_SHORT_SELLING,
    payload: value,
  }),

  // Order Settings
  setOrderType: value => ({ type: ACTIONS.SET_ORDER_TYPE, payload: value }),
  setLimitOffsetPercent: value => ({
    type: ACTIONS.SET_LIMIT_OFFSET_PERCENT,
    payload: value,
  }),
  setStopTriggerPercent: value => ({
    type: ACTIONS.SET_STOP_TRIGGER_PERCENT,
    payload: value,
  }),
  setMaxOpenPositions: value => ({
    type: ACTIONS.SET_MAX_OPEN_POSITIONS,
    payload: value,
  }),
  setEnableMaxPositions: value => ({
    type: ACTIONS.SET_ENABLE_MAX_POSITIONS,
    payload: value,
  }),

  // Rebalancing
  setEnableRebalancing: value => ({
    type: ACTIONS.SET_ENABLE_REBALANCING,
    payload: value,
  }),
  setRebalanceFrequency: value => ({
    type: ACTIONS.SET_REBALANCE_FREQUENCY,
    payload: value,
  }),
  setRebalanceThreshold: value => ({
    type: ACTIONS.SET_REBALANCE_THRESHOLD,
    payload: value,
  }),

  // Features
  setEnableWalkForward: value => ({
    type: ACTIONS.SET_ENABLE_WALK_FORWARD,
    payload: value,
  }),
  setInSampleRatio: value => ({
    type: ACTIONS.SET_IN_SAMPLE_RATIO,
    payload: value,
  }),
  setEnableBenchmark: value => ({
    type: ACTIONS.SET_ENABLE_BENCHMARK,
    payload: value,
  }),
  setBenchmark: value => ({ type: ACTIONS.SET_BENCHMARK, payload: value }),
  setEnableMonteCarlo: value => ({
    type: ACTIONS.SET_ENABLE_MONTE_CARLO,
    payload: value,
  }),
  setMonteCarloSimulations: value => ({
    type: ACTIONS.SET_MONTE_CARLO_SIMULATIONS,
    payload: value,
  }),
  setEnableOptimization: value => ({
    type: ACTIONS.SET_ENABLE_OPTIMIZATION,
    payload: value,
  }),
  setOptimizationObjective: value => ({
    type: ACTIONS.SET_OPTIMIZATION_OBJECTIVE,
    payload: value,
  }),
  setParamRanges: value => ({
    type: ACTIONS.SET_PARAM_RANGES,
    payload: value,
  }),
  setEnableComparison: value => ({
    type: ACTIONS.SET_ENABLE_COMPARISON,
    payload: value,
  }),
  setComparisonStrategies: value => ({
    type: ACTIONS.SET_COMPARISON_STRATEGIES,
    payload: value,
  }),

  // Filters
  setSectorFilter: value => ({
    type: ACTIONS.SET_SECTOR_FILTER,
    payload: value,
  }),

  // Results
  setResults: value => ({ type: ACTIONS.SET_RESULTS, payload: value }),
  setRawResults: value => ({ type: ACTIONS.SET_RAW_RESULTS, payload: value }),
  setValidationResults: value => ({
    type: ACTIONS.SET_VALIDATION_RESULTS,
    payload: value,
  }),
  setBenchmarkResults: value => ({
    type: ACTIONS.SET_BENCHMARK_RESULTS,
    payload: value,
  }),
  setMonteCarloResults: value => ({
    type: ACTIONS.SET_MONTE_CARLO_RESULTS,
    payload: value,
  }),
  setOptimizationResults: value => ({
    type: ACTIONS.SET_OPTIMIZATION_RESULTS,
    payload: value,
  }),
  setComparisonResults: value => ({
    type: ACTIONS.SET_COMPARISON_RESULTS,
    payload: value,
  }),
  setExtendedMetrics: value => ({
    type: ACTIONS.SET_EXTENDED_METRICS,
    payload: value,
  }),
  setRegimeAnalysis: value => ({
    type: ACTIONS.SET_REGIME_ANALYSIS,
    payload: value,
  }),
  setDataQuality: value => ({
    type: ACTIONS.SET_DATA_QUALITY,
    payload: value,
  }),
  setPortfolioAnalysis: value => ({
    type: ACTIONS.SET_PORTFOLIO_ANALYSIS,
    payload: value,
  }),
  setRollingMetrics: value => ({
    type: ACTIONS.SET_ROLLING_METRICS,
    payload: value,
  }),
  clearAllResults: () => ({ type: ACTIONS.CLEAR_ALL_RESULTS }),

  // UI
  setIsRunning: value => ({ type: ACTIONS.SET_IS_RUNNING, payload: value }),
  setIsRunningMonteCarlo: value => ({
    type: ACTIONS.SET_IS_RUNNING_MONTE_CARLO,
    payload: value,
  }),
  setIsRunningOptimization: value => ({
    type: ACTIONS.SET_IS_RUNNING_OPTIMIZATION,
    payload: value,
  }),
  setProgress: value => ({ type: ACTIONS.SET_PROGRESS, payload: value }),
  setError: value => ({ type: ACTIONS.SET_ERROR, payload: value }),
  setResultsTab: value => ({ type: ACTIONS.SET_RESULTS_TAB, payload: value }),
  setShowAdvanced: value => ({
    type: ACTIONS.SET_SHOW_ADVANCED,
    payload: value,
  }),
  setShowStrategyBuilder: value => ({
    type: ACTIONS.SET_SHOW_STRATEGY_BUILDER,
    payload: value,
  }),
  setShowExportMenu: value => ({
    type: ACTIONS.SET_SHOW_EXPORT_MENU,
    payload: value,
  }),
  setShowCandlestickChart: value => ({
    type: ACTIONS.SET_SHOW_CANDLESTICK_CHART,
    payload: value,
  }),
  setSelectedPriceChartSymbol: value => ({
    type: ACTIONS.SET_SELECTED_PRICE_CHART_SYMBOL,
    payload: value,
  }),
  setSelectedRollingMetric: value => ({
    type: ACTIONS.SET_SELECTED_ROLLING_METRIC,
    payload: value,
  }),

  // Strategies
  setCustomStrategies: value => ({
    type: ACTIONS.SET_CUSTOM_STRATEGIES,
    payload: value,
  }),
  setCurrentStrategyDefinition: value => ({
    type: ACTIONS.SET_CURRENT_STRATEGY_DEFINITION,
    payload: value,
  }),

  // Bulk
  resetConfig: () => ({ type: ACTIONS.RESET_CONFIG }),
  updateConfig: updates => ({ type: ACTIONS.UPDATE_CONFIG, payload: updates }),
  updateRiskManagement: updates => ({
    type: ACTIONS.UPDATE_RISK_MANAGEMENT,
    payload: updates,
  }),
  updateFeatures: updates => ({
    type: ACTIONS.UPDATE_FEATURES,
    payload: updates,
  }),
}

export default backtestReducer
