/**
 * Backtest Reducer Tests
 *
 * Tests for the centralized state management reducer
 */

import { describe, it, expect } from 'vitest'
import { backtestReducer, initialState, ACTIONS, actions } from './backtestReducer'
import { POSITION_SIZING_METHODS } from '../../services/backtest/positionSizing'
import { OPTIMIZATION_OBJECTIVES } from '../../services/backtest/optimizer'

describe('backtestReducer', () => {
  describe('initialState', () => {
    it('should have correct initial config values', () => {
      expect(initialState.config.assetClass).toBe('stocks')
      expect(initialState.config.selectedSymbols).toEqual(['AAPL', 'MSFT'])
      expect(initialState.config.strategy).toBe('rsi_momentum')
      expect(initialState.config.startDate).toBe('2023-01-01')
      expect(initialState.config.endDate).toBe('2024-01-01')
      expect(initialState.config.capital).toBe('10000')
      expect(initialState.config.commission).toBe('0.001')
    })

    it('should have correct initial position sizing values', () => {
      expect(initialState.positionSizing.method).toBe(POSITION_SIZING_METHODS.FIXED_PERCENT)
      expect(initialState.positionSizing.percent).toBe('95')
      expect(initialState.positionSizing.riskPerTrade).toBe('2')
    })

    it('should have correct initial risk management values', () => {
      expect(initialState.riskManagement.enableStopLoss).toBe(false)
      expect(initialState.riskManagement.stopLossPercent).toBe('5')
      expect(initialState.riskManagement.enableTakeProfit).toBe(false)
      expect(initialState.riskManagement.enableTrailingStop).toBe(false)
      expect(initialState.riskManagement.enableShortSelling).toBe(false)
    })

    it('should have correct initial feature flags', () => {
      expect(initialState.features.enableWalkForward).toBe(false)
      expect(initialState.features.enableBenchmark).toBe(false)
      expect(initialState.features.enableMonteCarlo).toBe(false)
      expect(initialState.features.enableOptimization).toBe(false)
      expect(initialState.features.enableComparison).toBe(false)
    })

    it('should have all results initialized to null', () => {
      expect(initialState.results.main).toBeNull()
      expect(initialState.results.raw).toBeNull()
      expect(initialState.results.validation).toBeNull()
      expect(initialState.results.benchmark).toBeNull()
      expect(initialState.results.monteCarlo).toBeNull()
      expect(initialState.results.optimization).toBeNull()
    })

    it('should have correct initial UI state', () => {
      expect(initialState.ui.isRunning).toBe(false)
      expect(initialState.ui.isRunningMonteCarlo).toBe(false)
      expect(initialState.ui.isRunningOptimization).toBe(false)
      expect(initialState.ui.error).toBeNull()
      expect(initialState.ui.resultsTab).toBe('performance')
      expect(initialState.ui.showAdvanced).toBe(false)
    })
  })

  describe('config actions', () => {
    it('should handle SET_ASSET_CLASS and reset symbols', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_ASSET_CLASS,
        payload: 'crypto',
      })

      expect(state.config.assetClass).toBe('crypto')
      expect(state.config.selectedSymbols).toEqual(['bitcoin', 'ethereum'])
    })

    it('should handle SET_ASSET_CLASS back to stocks', () => {
      const cryptoState = {
        ...initialState,
        config: { ...initialState.config, assetClass: 'crypto' },
      }
      const state = backtestReducer(cryptoState, {
        type: ACTIONS.SET_ASSET_CLASS,
        payload: 'stocks',
      })

      expect(state.config.assetClass).toBe('stocks')
      expect(state.config.selectedSymbols).toEqual(['AAPL', 'MSFT'])
    })

    it('should handle SET_SELECTED_SYMBOLS', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_SELECTED_SYMBOLS,
        payload: ['GOOGL', 'AMZN', 'TSLA'],
      })

      expect(state.config.selectedSymbols).toEqual(['GOOGL', 'AMZN', 'TSLA'])
    })

    it('should handle TOGGLE_SYMBOL to add a symbol', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.TOGGLE_SYMBOL,
        payload: 'GOOGL',
      })

      expect(state.config.selectedSymbols).toContain('GOOGL')
      expect(state.config.selectedSymbols).toContain('AAPL')
      expect(state.config.selectedSymbols).toContain('MSFT')
    })

    it('should handle TOGGLE_SYMBOL to remove a symbol', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.TOGGLE_SYMBOL,
        payload: 'AAPL',
      })

      expect(state.config.selectedSymbols).not.toContain('AAPL')
      expect(state.config.selectedSymbols).toContain('MSFT')
    })

    it('should handle SET_STRATEGY', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_STRATEGY,
        payload: 'ma_crossover',
      })

      expect(state.config.strategy).toBe('ma_crossover')
    })

    it('should handle SET_START_DATE', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_START_DATE,
        payload: '2022-01-01',
      })

      expect(state.config.startDate).toBe('2022-01-01')
    })

    it('should handle SET_END_DATE', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_END_DATE,
        payload: '2024-06-01',
      })

      expect(state.config.endDate).toBe('2024-06-01')
    })

    it('should handle SET_CAPITAL', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_CAPITAL,
        payload: '50000',
      })

      expect(state.config.capital).toBe('50000')
    })

    it('should handle SET_COMMISSION', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_COMMISSION,
        payload: '0.005',
      })

      expect(state.config.commission).toBe('0.005')
    })
  })

  describe('position sizing actions', () => {
    it('should handle SET_POSITION_SIZING_METHOD', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_POSITION_SIZING_METHOD,
        payload: POSITION_SIZING_METHODS.KELLY_CRITERION,
      })

      expect(state.positionSizing.method).toBe(POSITION_SIZING_METHODS.KELLY_CRITERION)
    })

    it('should handle SET_POSITION_SIZING_PERCENT', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_POSITION_SIZING_PERCENT,
        payload: '80',
      })

      expect(state.positionSizing.percent).toBe('80')
    })

    it('should handle SET_RISK_PER_TRADE', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_RISK_PER_TRADE,
        payload: '5',
      })

      expect(state.positionSizing.riskPerTrade).toBe('5')
    })
  })

  describe('risk management actions', () => {
    it('should handle SET_ENABLE_STOP_LOSS', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_ENABLE_STOP_LOSS,
        payload: true,
      })

      expect(state.riskManagement.enableStopLoss).toBe(true)
    })

    it('should handle SET_STOP_LOSS_PERCENT', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_STOP_LOSS_PERCENT,
        payload: '10',
      })

      expect(state.riskManagement.stopLossPercent).toBe('10')
    })

    it('should handle SET_STOP_LOSS_TYPE', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_STOP_LOSS_TYPE,
        payload: 'atr',
      })

      expect(state.riskManagement.stopLossType).toBe('atr')
    })

    it('should handle SET_ENABLE_TAKE_PROFIT', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_ENABLE_TAKE_PROFIT,
        payload: true,
      })

      expect(state.riskManagement.enableTakeProfit).toBe(true)
    })

    it('should handle SET_ENABLE_TRAILING_STOP', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_ENABLE_TRAILING_STOP,
        payload: true,
      })

      expect(state.riskManagement.enableTrailingStop).toBe(true)
    })

    it('should handle SET_ENABLE_SHORT_SELLING', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_ENABLE_SHORT_SELLING,
        payload: true,
      })

      expect(state.riskManagement.enableShortSelling).toBe(true)
    })
  })

  describe('feature toggle actions', () => {
    it('should handle SET_ENABLE_WALK_FORWARD', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_ENABLE_WALK_FORWARD,
        payload: true,
      })

      expect(state.features.enableWalkForward).toBe(true)
    })

    it('should handle SET_IN_SAMPLE_RATIO', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_IN_SAMPLE_RATIO,
        payload: 0.8,
      })

      expect(state.features.inSampleRatio).toBe(0.8)
    })

    it('should handle SET_ENABLE_BENCHMARK', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_ENABLE_BENCHMARK,
        payload: true,
      })

      expect(state.features.enableBenchmark).toBe(true)
    })

    it('should handle SET_BENCHMARK', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_BENCHMARK,
        payload: 'QQQ',
      })

      expect(state.features.benchmark).toBe('QQQ')
    })

    it('should handle SET_ENABLE_MONTE_CARLO', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_ENABLE_MONTE_CARLO,
        payload: true,
      })

      expect(state.features.enableMonteCarlo).toBe(true)
    })

    it('should handle SET_MONTE_CARLO_SIMULATIONS', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_MONTE_CARLO_SIMULATIONS,
        payload: '5000',
      })

      expect(state.features.monteCarloSimulations).toBe('5000')
    })

    it('should handle SET_ENABLE_OPTIMIZATION', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_ENABLE_OPTIMIZATION,
        payload: true,
      })

      expect(state.features.enableOptimization).toBe(true)
    })

    it('should handle SET_OPTIMIZATION_OBJECTIVE', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_OPTIMIZATION_OBJECTIVE,
        payload: OPTIMIZATION_OBJECTIVES.SORTINO_RATIO,
      })

      expect(state.features.optimizationObjective).toBe(OPTIMIZATION_OBJECTIVES.SORTINO_RATIO)
    })

    it('should handle SET_PARAM_RANGES', () => {
      const ranges = { rsiPeriod: { min: 10, max: 20, step: 2 } }
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_PARAM_RANGES,
        payload: ranges,
      })

      expect(state.features.paramRanges).toEqual(ranges)
    })

    it('should handle SET_ENABLE_COMPARISON', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_ENABLE_COMPARISON,
        payload: true,
      })

      expect(state.features.enableComparison).toBe(true)
    })

    it('should handle SET_COMPARISON_STRATEGIES', () => {
      const strategies = ['rsi_momentum', 'breakout', 'mean_reversion']
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_COMPARISON_STRATEGIES,
        payload: strategies,
      })

      expect(state.features.comparisonStrategies).toEqual(strategies)
    })
  })

  describe('results actions', () => {
    it('should handle SET_RESULTS', () => {
      const results = { totalReturn: 25.5, sharpeRatio: 1.2 }
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_RESULTS,
        payload: results,
      })

      expect(state.results.main).toEqual(results)
    })

    it('should handle SET_RAW_RESULTS', () => {
      const rawResults = { trades: [], equityCurve: [] }
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_RAW_RESULTS,
        payload: rawResults,
      })

      expect(state.results.raw).toEqual(rawResults)
    })

    it('should handle SET_VALIDATION_RESULTS', () => {
      const validation = { inSample: {}, outOfSample: {} }
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_VALIDATION_RESULTS,
        payload: validation,
      })

      expect(state.results.validation).toEqual(validation)
    })

    it('should handle SET_BENCHMARK_RESULTS', () => {
      const benchmark = { return: 15.2, correlation: 0.75 }
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_BENCHMARK_RESULTS,
        payload: benchmark,
      })

      expect(state.results.benchmark).toEqual(benchmark)
    })

    it('should handle SET_MONTE_CARLO_RESULTS', () => {
      const monteCarlo = { simulations: [], percentiles: {} }
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_MONTE_CARLO_RESULTS,
        payload: monteCarlo,
      })

      expect(state.results.monteCarlo).toEqual(monteCarlo)
    })

    it('should handle SET_OPTIMIZATION_RESULTS', () => {
      const optimization = { best: {}, all: [] }
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_OPTIMIZATION_RESULTS,
        payload: optimization,
      })

      expect(state.results.optimization).toEqual(optimization)
    })

    it('should handle SET_EXTENDED_METRICS', () => {
      const metrics = { omega: 1.5, tailRatio: 0.8 }
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_EXTENDED_METRICS,
        payload: metrics,
      })

      expect(state.results.extendedMetrics).toEqual(metrics)
    })

    it('should handle SET_REGIME_ANALYSIS', () => {
      const regime = { currentRegime: 'bull', history: [] }
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_REGIME_ANALYSIS,
        payload: regime,
      })

      expect(state.results.regimeAnalysis).toEqual(regime)
    })

    it('should handle SET_DATA_QUALITY', () => {
      const quality = { score: 85, warnings: [] }
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_DATA_QUALITY,
        payload: quality,
      })

      expect(state.results.dataQuality).toEqual(quality)
    })

    it('should handle CLEAR_ALL_RESULTS', () => {
      // First set some results
      let state = backtestReducer(initialState, {
        type: ACTIONS.SET_RESULTS,
        payload: { totalReturn: 25.5 },
      })
      state = backtestReducer(state, {
        type: ACTIONS.SET_RAW_RESULTS,
        payload: { trades: [] },
      })
      state = backtestReducer(state, {
        type: ACTIONS.SET_MONTE_CARLO_RESULTS,
        payload: { simulations: [] },
      })

      // Then clear all
      state = backtestReducer(state, { type: ACTIONS.CLEAR_ALL_RESULTS })

      expect(state.results.main).toBeNull()
      expect(state.results.raw).toBeNull()
      expect(state.results.monteCarlo).toBeNull()
      expect(state.results.validation).toBeNull()
      expect(state.results.benchmark).toBeNull()
    })
  })

  describe('UI state actions', () => {
    it('should handle SET_IS_RUNNING', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_IS_RUNNING,
        payload: true,
      })

      expect(state.ui.isRunning).toBe(true)
    })

    it('should handle SET_IS_RUNNING_MONTE_CARLO', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_IS_RUNNING_MONTE_CARLO,
        payload: true,
      })

      expect(state.ui.isRunningMonteCarlo).toBe(true)
    })

    it('should handle SET_IS_RUNNING_OPTIMIZATION', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_IS_RUNNING_OPTIMIZATION,
        payload: true,
      })

      expect(state.ui.isRunningOptimization).toBe(true)
    })

    it('should handle SET_PROGRESS', () => {
      const progress = { message: 'Running...', progress: 50 }
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_PROGRESS,
        payload: progress,
      })

      expect(state.ui.progress).toEqual(progress)
    })

    it('should handle SET_ERROR', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_ERROR,
        payload: 'Something went wrong',
      })

      expect(state.ui.error).toBe('Something went wrong')
    })

    it('should handle SET_RESULTS_TAB', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_RESULTS_TAB,
        payload: 'trades',
      })

      expect(state.ui.resultsTab).toBe('trades')
    })

    it('should handle SET_SHOW_ADVANCED', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_SHOW_ADVANCED,
        payload: true,
      })

      expect(state.ui.showAdvanced).toBe(true)
    })

    it('should handle SET_SHOW_STRATEGY_BUILDER', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_SHOW_STRATEGY_BUILDER,
        payload: true,
      })

      expect(state.ui.showStrategyBuilder).toBe(true)
    })

    it('should handle SET_SHOW_EXPORT_MENU', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_SHOW_EXPORT_MENU,
        payload: true,
      })

      expect(state.ui.showExportMenu).toBe(true)
    })

    it('should handle SET_SHOW_CANDLESTICK_CHART', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_SHOW_CANDLESTICK_CHART,
        payload: false,
      })

      expect(state.ui.showCandlestickChart).toBe(false)
    })

    it('should handle SET_SELECTED_PRICE_CHART_SYMBOL', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_SELECTED_PRICE_CHART_SYMBOL,
        payload: 'GOOGL',
      })

      expect(state.ui.selectedPriceChartSymbol).toBe('GOOGL')
    })

    it('should handle SET_SELECTED_ROLLING_METRIC', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_SELECTED_ROLLING_METRIC,
        payload: 'rollingVolatility',
      })

      expect(state.ui.selectedRollingMetric).toBe('rollingVolatility')
    })
  })

  describe('strategy actions', () => {
    it('should handle SET_CUSTOM_STRATEGIES', () => {
      const customStrategies = [
        { id: '1', name: 'My Strategy' },
        { id: '2', name: 'Another Strategy' },
      ]
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_CUSTOM_STRATEGIES,
        payload: customStrategies,
      })

      expect(state.strategies.custom).toEqual(customStrategies)
    })

    it('should handle SET_CURRENT_STRATEGY_DEFINITION', () => {
      const definition = { rules: [], indicators: [] }
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_CURRENT_STRATEGY_DEFINITION,
        payload: definition,
      })

      expect(state.strategies.currentDefinition).toEqual(definition)
    })
  })

  describe('bulk actions', () => {
    it('should handle RESET_CONFIG', () => {
      // First modify some state
      let state = backtestReducer(initialState, {
        type: ACTIONS.SET_CAPITAL,
        payload: '50000',
      })
      state = backtestReducer(state, {
        type: ACTIONS.SET_STRATEGY,
        payload: 'breakout',
      })
      state = backtestReducer(state, {
        type: ACTIONS.SET_RESULTS,
        payload: { totalReturn: 25.5 },
      })
      state = backtestReducer(state, {
        type: ACTIONS.SET_ERROR,
        payload: 'Some error',
      })

      // Then reset
      state = backtestReducer(state, { type: ACTIONS.RESET_CONFIG })

      expect(state.config.capital).toBe('10000')
      expect(state.config.strategy).toBe('rsi_momentum')
      expect(state.results.main).toBeNull()
      expect(state.ui.error).toBeNull()
    })

    it('should handle UPDATE_CONFIG', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.UPDATE_CONFIG,
        payload: {
          capital: '25000',
          strategy: 'breakout',
          startDate: '2022-06-01',
        },
      })

      expect(state.config.capital).toBe('25000')
      expect(state.config.strategy).toBe('breakout')
      expect(state.config.startDate).toBe('2022-06-01')
      // Other values should remain unchanged
      expect(state.config.assetClass).toBe('stocks')
    })

    it('should handle UPDATE_RISK_MANAGEMENT', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.UPDATE_RISK_MANAGEMENT,
        payload: {
          enableStopLoss: true,
          stopLossPercent: '8',
          enableTakeProfit: true,
        },
      })

      expect(state.riskManagement.enableStopLoss).toBe(true)
      expect(state.riskManagement.stopLossPercent).toBe('8')
      expect(state.riskManagement.enableTakeProfit).toBe(true)
      // Other values should remain unchanged
      expect(state.riskManagement.enableTrailingStop).toBe(false)
    })

    it('should handle UPDATE_FEATURES', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.UPDATE_FEATURES,
        payload: {
          enableWalkForward: true,
          enableBenchmark: true,
          benchmark: 'QQQ',
        },
      })

      expect(state.features.enableWalkForward).toBe(true)
      expect(state.features.enableBenchmark).toBe(true)
      expect(state.features.benchmark).toBe('QQQ')
      // Other values should remain unchanged
      expect(state.features.enableMonteCarlo).toBe(false)
    })
  })

  describe('action creators', () => {
    it('should create correct action for setAssetClass', () => {
      expect(actions.setAssetClass('crypto')).toEqual({
        type: ACTIONS.SET_ASSET_CLASS,
        payload: 'crypto',
      })
    })

    it('should create correct action for toggleSymbol', () => {
      expect(actions.toggleSymbol('GOOGL')).toEqual({
        type: ACTIONS.TOGGLE_SYMBOL,
        payload: 'GOOGL',
      })
    })

    it('should create correct action for setProgress', () => {
      const progress = { message: 'Running...', progress: 50 }
      expect(actions.setProgress(progress)).toEqual({
        type: ACTIONS.SET_PROGRESS,
        payload: progress,
      })
    })

    it('should create correct action for clearAllResults', () => {
      expect(actions.clearAllResults()).toEqual({
        type: ACTIONS.CLEAR_ALL_RESULTS,
      })
    })

    it('should create correct action for resetConfig', () => {
      expect(actions.resetConfig()).toEqual({
        type: ACTIONS.RESET_CONFIG,
      })
    })

    it('should create correct action for updateConfig', () => {
      const updates = { capital: '50000', strategy: 'breakout' }
      expect(actions.updateConfig(updates)).toEqual({
        type: ACTIONS.UPDATE_CONFIG,
        payload: updates,
      })
    })
  })

  describe('edge cases', () => {
    it('should handle unknown action type gracefully', () => {
      const state = backtestReducer(initialState, {
        type: 'UNKNOWN_ACTION',
        payload: 'test',
      })

      // Should return unchanged state
      expect(state).toEqual(initialState)
    })

    it('should handle empty payload for toggle symbol', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.TOGGLE_SYMBOL,
        payload: '',
      })

      // Empty string should be added if not present
      expect(state.config.selectedSymbols).toContain('')
    })

    it('should maintain state immutability', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_CAPITAL,
        payload: '50000',
      })

      // Original state should be unchanged
      expect(initialState.config.capital).toBe('10000')
      expect(state.config.capital).toBe('50000')
      expect(state).not.toBe(initialState)
    })

    it('should maintain nested state immutability', () => {
      const state = backtestReducer(initialState, {
        type: ACTIONS.SET_ENABLE_STOP_LOSS,
        payload: true,
      })

      // Original nested state should be unchanged
      expect(initialState.riskManagement.enableStopLoss).toBe(false)
      expect(state.riskManagement.enableStopLoss).toBe(true)
      expect(state.riskManagement).not.toBe(initialState.riskManagement)
    })
  })
})

describe('transaction cost actions', () => {
  it('should handle SET_SLIPPAGE_PERCENT', () => {
    const state = backtestReducer(initialState, {
      type: ACTIONS.SET_SLIPPAGE_PERCENT,
      payload: '0.5',
    })

    expect(state.transactionCosts.slippagePercent).toBe('0.5')
  })

  it('should handle SET_BID_ASK_SPREAD', () => {
    const state = backtestReducer(initialState, {
      type: ACTIONS.SET_BID_ASK_SPREAD,
      payload: '15',
    })

    expect(state.transactionCosts.bidAskSpread).toBe('15')
  })

  it('should handle SET_MARKET_IMPACT_COEFF', () => {
    const state = backtestReducer(initialState, {
      type: ACTIONS.SET_MARKET_IMPACT_COEFF,
      payload: '0.2',
    })

    expect(state.transactionCosts.marketImpactCoeff).toBe('0.2')
  })

  it('should handle SET_ENABLE_PARTIAL_FILLS', () => {
    const state = backtestReducer(initialState, {
      type: ACTIONS.SET_ENABLE_PARTIAL_FILLS,
      payload: true,
    })

    expect(state.transactionCosts.enablePartialFills).toBe(true)
  })
})

describe('order settings actions', () => {
  it('should handle SET_ORDER_TYPE', () => {
    const state = backtestReducer(initialState, {
      type: ACTIONS.SET_ORDER_TYPE,
      payload: 'limit',
    })

    expect(state.orderSettings.orderType).toBe('limit')
  })

  it('should handle SET_LIMIT_OFFSET_PERCENT', () => {
    const state = backtestReducer(initialState, {
      type: ACTIONS.SET_LIMIT_OFFSET_PERCENT,
      payload: '1.0',
    })

    expect(state.orderSettings.limitOffsetPercent).toBe('1.0')
  })

  it('should handle SET_MAX_OPEN_POSITIONS', () => {
    const state = backtestReducer(initialState, {
      type: ACTIONS.SET_MAX_OPEN_POSITIONS,
      payload: '10',
    })

    expect(state.orderSettings.maxOpenPositions).toBe('10')
  })

  it('should handle SET_ENABLE_MAX_POSITIONS', () => {
    const state = backtestReducer(initialState, {
      type: ACTIONS.SET_ENABLE_MAX_POSITIONS,
      payload: true,
    })

    expect(state.orderSettings.enableMaxPositions).toBe(true)
  })
})

describe('rebalancing actions', () => {
  it('should handle SET_ENABLE_REBALANCING', () => {
    const state = backtestReducer(initialState, {
      type: ACTIONS.SET_ENABLE_REBALANCING,
      payload: true,
    })

    expect(state.rebalancing.enabled).toBe(true)
  })

  it('should handle SET_REBALANCE_FREQUENCY', () => {
    const state = backtestReducer(initialState, {
      type: ACTIONS.SET_REBALANCE_FREQUENCY,
      payload: 'quarterly',
    })

    expect(state.rebalancing.frequency).toBe('quarterly')
  })

  it('should handle SET_REBALANCE_THRESHOLD', () => {
    const state = backtestReducer(initialState, {
      type: ACTIONS.SET_REBALANCE_THRESHOLD,
      payload: '10',
    })

    expect(state.rebalancing.threshold).toBe('10')
  })
})

describe('filter actions', () => {
  it('should handle SET_SECTOR_FILTER', () => {
    const state = backtestReducer(initialState, {
      type: ACTIONS.SET_SECTOR_FILTER,
      payload: 'Technology',
    })

    expect(state.filters.sectorFilter).toBe('Technology')
  })
})
