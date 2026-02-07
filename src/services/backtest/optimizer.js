/**
 * Parameter Optimization Module
 * Grid search and optimization for strategy parameters
 */

import { runBacktest } from './engine'
import { standardDeviation as calculateStdDev } from './mathUtils'

/**
 * Optimization objectives
 */
export const OPTIMIZATION_OBJECTIVES = {
  SHARPE_RATIO: 'sharpeRatio',
  TOTAL_RETURN: 'totalReturn',
  CALMAR_RATIO: 'calmarRatio',
  PROFIT_FACTOR: 'profitFactor',
  WIN_RATE: 'winRate',
  SORTINO_RATIO: 'sortinoRatio',
}

/**
 * Generate all parameter combinations for grid search
 *
 * @param {Object} paramRanges - Object with parameter names and their ranges
 * Example: { rsiPeriod: { min: 10, max: 20, step: 2 }, smaPeriod: { min: 20, max: 100, step: 10 } }
 * @returns {Object[]} Array of parameter combination objects
 */
export function generateParameterCombinations(paramRanges) {
  const keys = Object.keys(paramRanges)
  if (keys.length === 0) return [{}]

  // Generate values for each parameter
  const paramValues = {}
  for (const key of keys) {
    const { min, max, step } = paramRanges[key]
    paramValues[key] = []
    for (let value = min; value <= max; value += step) {
      paramValues[key].push(value)
    }
  }

  // Generate all combinations
  const combinations = []

  function generate(index, current) {
    if (index === keys.length) {
      combinations.push({ ...current })
      return
    }

    const key = keys[index]
    for (const value of paramValues[key]) {
      current[key] = value
      generate(index + 1, current)
    }
  }

  generate(0, {})
  return combinations
}

/**
 * Calculate the total number of combinations
 *
 * @param {Object} paramRanges - Parameter ranges
 * @returns {number} Total number of combinations
 */
export function countCombinations(paramRanges) {
  return Object.values(paramRanges).reduce((total, { min, max, step }) => {
    const count = Math.floor((max - min) / step) + 1
    return total * count
  }, 1)
}

/**
 * Run grid search optimization
 *
 * @param {Object} config - Base backtest configuration
 * @param {Object} paramRanges - Parameter ranges to optimize
 * @param {Object} options - Optimization options
 * @param {string} options.objective - Optimization objective (default: sharpeRatio)
 * @param {number} options.maxCombinations - Maximum combinations to test (default: 1000)
 * @param {boolean} options.parallel - Run in parallel (not implemented yet)
 * @param {Function} options.onProgress - Progress callback
 * @returns {Promise<Object>} Optimization results
 */
export async function runGridSearch(config, paramRanges, options = {}) {
  const {
    objective = OPTIMIZATION_OBJECTIVES.SHARPE_RATIO,
    maxCombinations = 1000,
    onProgress,
  } = options

  const combinations = generateParameterCombinations(paramRanges)

  // Limit combinations if too many
  const testedCombinations =
    combinations.length > maxCombinations ? combinations.slice(0, maxCombinations) : combinations

  const results = []
  const startTime = Date.now()

  for (let i = 0; i < testedCombinations.length; i++) {
    const params = testedCombinations[i]

    // Report progress
    onProgress?.({
      current: i + 1,
      total: testedCombinations.length,
      progress: ((i + 1) / testedCombinations.length) * 100,
      currentParams: params,
      elapsedMs: Date.now() - startTime,
    })

    try {
      // Create modified config with strategy parameters
      const backtestConfig = {
        ...config,
        strategyParams: params,
        onProgress: null, // Disable inner progress reporting
      }

      const result = await runBacktest(backtestConfig)

      results.push({
        params,
        metrics: {
          totalReturn: result.metrics.totalReturn,
          sharpeRatio: result.metrics.sharpeRatio,
          sortinoRatio: result.metrics.sortinoRatio,
          maxDrawdown: result.metrics.maxDrawdown,
          calmarRatio: result.metrics.calmarRatio,
          winRate: result.metrics.winRate,
          profitFactor: result.metrics.profitFactor,
          totalTrades: result.metrics.totalTrades,
        },
        objectiveValue: result.metrics[objective] || 0,
      })
    } catch (error) {
      // Log error but continue with other combinations
      console.warn(`Optimization error for params ${JSON.stringify(params)}:`, error.message)
      results.push({
        params,
        error: error.message,
        objectiveValue: -Infinity,
      })
    }
  }

  // Sort by objective (descending for most metrics, ascending for drawdown)
  const isMinimize = objective === 'maxDrawdown'
  results.sort((a, b) => {
    const aVal =
      a.objectiveValue === -Infinity ? (isMinimize ? Infinity : -Infinity) : a.objectiveValue
    const bVal =
      b.objectiveValue === -Infinity ? (isMinimize ? Infinity : -Infinity) : b.objectiveValue
    return isMinimize ? aVal - bVal : bVal - aVal
  })

  // Calculate Pareto frontier
  const paretoFrontier = calculateParetoFrontier(results, ['sharpeRatio', 'maxDrawdown'])

  const endTime = Date.now()

  return {
    results,
    best: results[0],
    paretoFrontier,
    totalCombinations: testedCombinations.length,
    skippedCombinations: combinations.length - testedCombinations.length,
    elapsedMs: endTime - startTime,
    objective,
  }
}

/**
 * Calculate Pareto frontier (non-dominated solutions)
 * For multi-objective optimization
 *
 * @param {Object[]} results - Optimization results
 * @param {string[]} objectives - Objective metric names
 * @returns {Object[]} Pareto frontier solutions
 */
export function calculateParetoFrontier(results, objectives = ['sharpeRatio', 'maxDrawdown']) {
  // Filter out error results
  const validResults = results.filter(r => !r.error && r.metrics)

  if (validResults.length === 0) return []

  // Determine direction for each objective (true = higher is better)
  const maximize = {
    sharpeRatio: true,
    sortinoRatio: true,
    totalReturn: true,
    calmarRatio: true,
    winRate: true,
    profitFactor: true,
    maxDrawdown: false, // Lower (less negative) is better
  }

  // Find non-dominated solutions
  const paretoSet = validResults.filter(r1 => {
    // Check if r1 is dominated by any other result
    const isDominated = validResults.some(r2 => {
      if (r1 === r2) return false

      // r2 dominates r1 if r2 is better or equal in all objectives
      // and strictly better in at least one
      let allBetterOrEqual = true
      let oneBetter = false

      for (const obj of objectives) {
        const v1 = r1.metrics?.[obj] ?? (maximize[obj] ? -Infinity : Infinity)
        const v2 = r2.metrics?.[obj] ?? (maximize[obj] ? -Infinity : Infinity)

        if (maximize[obj]) {
          if (v2 < v1) allBetterOrEqual = false
          if (v2 > v1) oneBetter = true
        } else {
          // For drawdown, less negative is better
          if (v2 > v1) allBetterOrEqual = false
          if (v2 < v1) oneBetter = true
        }
      }

      return allBetterOrEqual && oneBetter
    })

    return !isDominated
  })

  return paretoSet
}

/**
 * Run random search optimization (faster for large parameter spaces)
 *
 * @param {Object} config - Base backtest configuration
 * @param {Object} paramRanges - Parameter ranges
 * @param {Object} options - Optimization options
 * @returns {Promise<Object>} Optimization results
 */
export async function runRandomSearch(config, paramRanges, options = {}) {
  const { objective = OPTIMIZATION_OBJECTIVES.SHARPE_RATIO, iterations = 100, onProgress } = options

  const results = []
  const startTime = Date.now()

  for (let i = 0; i < iterations; i++) {
    // Generate random parameters
    const params = {}
    for (const [key, range] of Object.entries(paramRanges)) {
      const { min, max, step } = range
      const steps = Math.floor((max - min) / step)
      const randomStep = Math.floor(Math.random() * (steps + 1))
      params[key] = min + randomStep * step
    }

    onProgress?.({
      current: i + 1,
      total: iterations,
      progress: ((i + 1) / iterations) * 100,
      currentParams: params,
      elapsedMs: Date.now() - startTime,
    })

    try {
      const backtestConfig = {
        ...config,
        strategyParams: params,
        onProgress: null,
      }

      const result = await runBacktest(backtestConfig)

      results.push({
        params,
        metrics: {
          totalReturn: result.metrics.totalReturn,
          sharpeRatio: result.metrics.sharpeRatio,
          sortinoRatio: result.metrics.sortinoRatio,
          maxDrawdown: result.metrics.maxDrawdown,
          calmarRatio: result.metrics.calmarRatio,
          winRate: result.metrics.winRate,
          profitFactor: result.metrics.profitFactor,
          totalTrades: result.metrics.totalTrades,
        },
        objectiveValue: result.metrics[objective] || 0,
      })
    } catch (error) {
      results.push({
        params,
        error: error.message,
        objectiveValue: -Infinity,
      })
    }
  }

  // Sort by objective
  const isMinimize = objective === 'maxDrawdown'
  results.sort((a, b) =>
    isMinimize ? a.objectiveValue - b.objectiveValue : b.objectiveValue - a.objectiveValue
  )

  return {
    results,
    best: results[0],
    paretoFrontier: calculateParetoFrontier(results),
    totalIterations: iterations,
    elapsedMs: Date.now() - startTime,
    objective,
  }
}

/**
 * Get optimization summary statistics
 *
 * @param {Object[]} results - Optimization results
 * @returns {Object} Summary statistics
 */
export function getOptimizationSummary(results) {
  const validResults = results.filter(r => !r.error && r.metrics)

  if (validResults.length === 0) {
    return {
      count: 0,
      errorCount: results.length,
      metrics: {},
    }
  }

  const metrics = ['sharpeRatio', 'totalReturn', 'maxDrawdown', 'winRate']
  const summary = {}

  for (const metric of metrics) {
    const values = validResults
      .map(r => r.metrics[metric])
      .filter(v => v !== undefined && !isNaN(v))

    if (values.length > 0) {
      values.sort((a, b) => a - b)
      summary[metric] = {
        min: values[0],
        max: values[values.length - 1],
        mean: values.reduce((a, b) => a + b, 0) / values.length,
        median: values[Math.floor(values.length / 2)],
        std: calculateStdDev(values),
      }
    }
  }

  return {
    count: validResults.length,
    errorCount: results.length - validResults.length,
    metrics: summary,
  }
}

// calculateStdDev is now imported from ./mathUtils (aliased from standardDeviation)

/**
 * Define strategy parameter configurations
 * Maps strategy IDs to their customizable parameters
 */
export const STRATEGY_PARAMETERS = {
  ma_crossover: {
    name: 'Moving Average Crossover',
    params: {
      fastPeriod: { label: 'Fast MA Period', min: 5, max: 100, step: 5, default: 50 },
      slowPeriod: { label: 'Slow MA Period', min: 50, max: 300, step: 10, default: 200 },
    },
  },
  rsi_momentum: {
    name: 'RSI Momentum',
    params: {
      rsiPeriod: { label: 'RSI Period', min: 5, max: 30, step: 1, default: 14 },
      oversold: { label: 'Oversold Level', min: 15, max: 40, step: 5, default: 30 },
      overbought: { label: 'Overbought Level', min: 60, max: 85, step: 5, default: 70 },
    },
  },
  breakout: {
    name: 'Breakout Strategy',
    params: {
      lookbackPeriod: { label: 'Lookback Period', min: 50, max: 300, step: 10, default: 252 },
      exitMaPeriod: { label: 'Exit MA Period', min: 10, max: 50, step: 5, default: 20 },
    },
  },
  mean_reversion: {
    name: 'Mean Reversion',
    params: {
      bbPeriod: { label: 'BB Period', min: 10, max: 50, step: 5, default: 20 },
      bbStdDev: { label: 'BB Std Dev', min: 1, max: 3, step: 0.5, default: 2 },
    },
  },
  trend_following: {
    name: 'Trend Following',
    params: {
      emaPeriod: { label: 'EMA Period', min: 10, max: 50, step: 5, default: 26 },
      macdFast: { label: 'MACD Fast', min: 8, max: 20, step: 2, default: 12 },
      macdSlow: { label: 'MACD Slow', min: 20, max: 40, step: 2, default: 26 },
      macdSignal: { label: 'MACD Signal', min: 5, max: 15, step: 1, default: 9 },
    },
  },
  rsi_aggressive: {
    name: 'RSI Aggressive',
    params: {
      rsiPeriod: { label: 'RSI Period', min: 5, max: 30, step: 1, default: 14 },
      oversold: { label: 'Oversold Level', min: 10, max: 35, step: 5, default: 20 },
      overbought: { label: 'Overbought Level', min: 65, max: 90, step: 5, default: 80 },
    },
  },
  ma_crossover_fast: {
    name: 'MA Crossover (Fast)',
    params: {
      fastPeriod: { label: 'Short MA Period', min: 5, max: 50, step: 5, default: 20 },
      slowPeriod: { label: 'Long MA Period', min: 20, max: 100, step: 5, default: 50 },
    },
  },
}

/**
 * Get default parameter ranges for a strategy
 *
 * @param {string} strategyId - Strategy identifier
 * @returns {Object} Parameter ranges for optimization
 */
export function getStrategyParameterRanges(strategyId) {
  const strategyConfig = STRATEGY_PARAMETERS[strategyId]
  if (!strategyConfig) return {}

  const ranges = {}
  for (const [key, config] of Object.entries(strategyConfig.params)) {
    ranges[key] = {
      min: config.min,
      max: config.max,
      step: config.step,
    }
  }
  return ranges
}
