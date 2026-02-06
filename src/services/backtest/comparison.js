/**
 * Strategy Comparison Module
 * Compare multiple strategies side-by-side
 */

import { runBacktest } from './engine'
import { correlation as rawCorrelation } from './mathUtils'

/**
 * Colors for strategy lines in comparison charts
 */
export const STRATEGY_COLORS = [
  'var(--accent-primary)',
  'var(--accent-green)',
  'var(--accent-orange)',
  'var(--accent-red)',
  '#9b59b6',
  '#3498db',
  '#e74c3c',
  '#2ecc71',
]

/**
 * Run backtests for multiple strategies and compare results
 * @param {Object[]} configs - Array of backtest configurations
 * @param {Object} options - Comparison options
 * @returns {Object} Comparison results
 */
export async function runStrategyComparison(configs, options = {}) {
  const { onProgress } = options
  const results = []

  for (let i = 0; i < configs.length; i++) {
    const config = configs[i]

    if (onProgress) {
      onProgress({
        current: i + 1,
        total: configs.length,
        message: `Running backtest for ${config.strategyName || config.strategyId}...`,
      })
    }

    try {
      const result = await runBacktest(config)
      results.push({
        strategyId: config.strategyId || `strategy_${i}`,
        strategyName: config.strategyName || config.strategyId || `Strategy ${i + 1}`,
        config,
        results: result,
        error: null,
      })
    } catch (error) {
      results.push({
        strategyId: config.strategyId || `strategy_${i}`,
        strategyName: config.strategyName || config.strategyId || `Strategy ${i + 1}`,
        config,
        results: null,
        error: error.message,
      })
    }
  }

  // Filter successful results
  const successfulResults = results.filter(r => r.results !== null)

  if (successfulResults.length === 0) {
    return {
      strategies: results,
      comparison: null,
      differentials: null,
      correlations: null,
      error: 'All backtests failed',
    }
  }

  return {
    strategies: results,
    comparison: generateComparisonTable(successfulResults),
    differentials: calculateDifferentials(successfulResults),
    correlations: calculateStrategyCorrelations(successfulResults),
    rankings: calculateRankings(successfulResults),
    bestStrategy: findBestStrategy(successfulResults),
    summary: generateComparisonSummary(successfulResults),
  }
}

/**
 * Generate comparison table with metrics for each strategy
 * @param {Object[]} results - Array of successful backtest results
 * @returns {Object} Comparison table data
 */
function generateComparisonTable(results) {
  const metrics = [
    'totalReturn',
    'cagr',
    'sharpeRatio',
    'sortinoRatio',
    'maxDrawdown',
    'calmarRatio',
    'winRate',
    'profitFactor',
    'totalTrades',
    'valueAtRisk',
    'ulcerIndex',
  ]

  const table = {}

  for (const metric of metrics) {
    table[metric] = results
      .map(r => ({
        strategy: r.strategyName,
        strategyId: r.strategyId,
        value: r.results.metrics?.[metric] ?? r.results[metric] ?? null,
        rank: 0, // calculated below
      }))
      .filter(item => item.value !== null)

    // Rank strategies (handle both higher-is-better and lower-is-better metrics)
    const lowerIsBetter = ['maxDrawdown', 'valueAtRisk', 'ulcerIndex']
    table[metric].sort((a, b) => {
      if (lowerIsBetter.includes(metric)) {
        // For drawdown/risk metrics, less negative (closer to 0) is better
        return Math.abs(a.value) - Math.abs(b.value)
      }
      return b.value - a.value
    })

    table[metric].forEach((item, i) => {
      item.rank = i + 1
    })
  }

  return table
}

/**
 * Calculate differential metrics between strategies
 * @param {Object[]} results - Array of successful backtest results
 * @returns {Object} Differential analysis
 */
function calculateDifferentials(results) {
  if (results.length < 2) return null

  const differentials = []

  // Compare each pair of strategies
  for (let i = 0; i < results.length; i++) {
    for (let j = i + 1; j < results.length; j++) {
      const strat1 = results[i]
      const strat2 = results[j]

      const metrics1 = strat1.results.metrics || strat1.results
      const metrics2 = strat2.results.metrics || strat2.results

      differentials.push({
        strategy1: strat1.strategyName,
        strategy2: strat2.strategyName,
        returnDiff: Number(((metrics1.totalReturn || 0) - (metrics2.totalReturn || 0)).toFixed(2)),
        sharpeDiff: Number(((metrics1.sharpeRatio || 0) - (metrics2.sharpeRatio || 0)).toFixed(2)),
        drawdownDiff: Number(
          (Math.abs(metrics1.maxDrawdown || 0) - Math.abs(metrics2.maxDrawdown || 0)).toFixed(2)
        ),
        winRateDiff: Number(((metrics1.winRate || 0) - (metrics2.winRate || 0)).toFixed(1)),
        tradeDiff: (metrics1.totalTrades || 0) - (metrics2.totalTrades || 0),
      })
    }
  }

  return differentials
}

/**
 * Calculate correlation between strategy equity curves
 * @param {Object[]} results - Array of successful backtest results
 * @returns {Object} Correlation matrix
 */
function calculateStrategyCorrelations(results) {
  if (results.length < 2) return null

  const correlations = {}

  for (let i = 0; i < results.length; i++) {
    const strat1 = results[i]
    correlations[strat1.strategyId] = {}

    for (let j = 0; j < results.length; j++) {
      const strat2 = results[j]

      if (i === j) {
        correlations[strat1.strategyId][strat2.strategyId] = 1.0
      } else {
        // Calculate correlation of daily returns
        const returns1 = calculateDailyReturns(strat1.results.equityCurve)
        const returns2 = calculateDailyReturns(strat2.results.equityCurve)

        correlations[strat1.strategyId][strat2.strategyId] = correlation(returns1, returns2)
      }
    }
  }

  return correlations
}

/**
 * Calculate daily returns from equity curve
 * @param {number[]} equity - Equity curve
 * @returns {number[]} Daily returns
 */
function calculateDailyReturns(equity) {
  if (!equity || equity.length < 2) return []

  const returns = []
  for (let i = 1; i < equity.length; i++) {
    returns.push((equity[i] - equity[i - 1]) / equity[i - 1])
  }
  return returns
}

/**
 * Wrapper around canonical correlation that aligns arrays and rounds to 2 decimals.
 * Preserves the original contract for this module.
 */
function correlation(x, y) {
  if (!x || !y || x.length < 2 || y.length < 2) return 0
  const n = Math.min(x.length, y.length)
  const raw = rawCorrelation(x.slice(0, n), y.slice(0, n))
  return raw === 0 ? 0 : Number(raw.toFixed(2))
}

/**
 * Calculate overall rankings for each strategy
 * @param {Object[]} results - Array of successful backtest results
 * @returns {Object[]} Ranked strategies with scores
 */
function calculateRankings(results) {
  const rankings = results.map(r => {
    const metrics = r.results.metrics || r.results

    // Weighted scoring (higher is better)
    // Weights reflect typical institutional priorities
    const score =
      (metrics.sharpeRatio || 0) * 30 +
      (metrics.calmarRatio || 0) * 20 +
      (metrics.profitFactor || 1) * 15 +
      (metrics.winRate || 0) * 0.2 +
      (metrics.totalReturn || 0) * 0.1 -
      Math.abs(metrics.maxDrawdown || 0) * 0.5 -
      (metrics.ulcerIndex || 0) * 5

    return {
      strategyId: r.strategyId,
      strategyName: r.strategyName,
      score: Number(score.toFixed(2)),
      metrics: {
        totalReturn: metrics.totalReturn,
        sharpeRatio: metrics.sharpeRatio,
        maxDrawdown: metrics.maxDrawdown,
        winRate: metrics.winRate,
      },
    }
  })

  // Sort by score descending
  rankings.sort((a, b) => b.score - a.score)

  // Assign ranks
  rankings.forEach((r, i) => {
    r.rank = i + 1
  })

  return rankings
}

/**
 * Find the best strategy based on composite score
 * @param {Object[]} results - Array of successful backtest results
 * @returns {Object} Best strategy info
 */
function findBestStrategy(results) {
  const rankings = calculateRankings(results)

  if (rankings.length === 0) return null

  const best = rankings[0]
  const strategyResult = results.find(r => r.strategyId === best.strategyId)

  return {
    strategyId: best.strategyId,
    strategyName: best.strategyName,
    score: best.score,
    metrics: strategyResult?.results?.metrics || strategyResult?.results,
    reason: generateBestStrategyReason(best, strategyResult),
  }
}

/**
 * Generate explanation for why strategy is ranked best
 * @param {Object} best - Best strategy ranking object
 * @param {Object} strategyResult - Full strategy result
 * @returns {string} Explanation
 */
function generateBestStrategyReason(best, strategyResult) {
  const metrics = strategyResult?.results?.metrics || strategyResult?.results || {}

  const reasons = []

  if (metrics.sharpeRatio >= 1.5) {
    reasons.push('excellent risk-adjusted returns')
  } else if (metrics.sharpeRatio >= 1.0) {
    reasons.push('good risk-adjusted returns')
  }

  if (Math.abs(metrics.maxDrawdown) < 15) {
    reasons.push('low drawdown risk')
  }

  if (metrics.profitFactor >= 2.0) {
    reasons.push('strong profit factor')
  }

  if (metrics.winRate >= 60) {
    reasons.push('high win rate')
  }

  if (reasons.length === 0) {
    reasons.push('best overall composite score')
  }

  return `Best strategy due to ${reasons.join(', ')}`
}

/**
 * Generate comparison summary
 * @param {Object[]} results - Array of successful backtest results
 * @returns {Object} Summary statistics
 */
function generateComparisonSummary(results) {
  const allReturns = results.map(r => (r.results.metrics || r.results).totalReturn || 0)
  const allSharpes = results.map(r => (r.results.metrics || r.results).sharpeRatio || 0)
  const allDrawdowns = results.map(r => Math.abs((r.results.metrics || r.results).maxDrawdown || 0))

  return {
    strategiesCompared: results.length,
    avgReturn: Number((allReturns.reduce((a, b) => a + b, 0) / allReturns.length).toFixed(2)),
    maxReturn: Number(Math.max(...allReturns).toFixed(2)),
    minReturn: Number(Math.min(...allReturns).toFixed(2)),
    avgSharpe: Number((allSharpes.reduce((a, b) => a + b, 0) / allSharpes.length).toFixed(2)),
    maxSharpe: Number(Math.max(...allSharpes).toFixed(2)),
    avgDrawdown: Number((allDrawdowns.reduce((a, b) => a + b, 0) / allDrawdowns.length).toFixed(2)),
    minDrawdown: Number(Math.min(...allDrawdowns).toFixed(2)),
    returnSpread: Number((Math.max(...allReturns) - Math.min(...allReturns)).toFixed(2)),
  }
}

/**
 * Format metric name for display
 * @param {string} metric - Metric key
 * @returns {string} Formatted name
 */
export function formatMetricName(metric) {
  const names = {
    totalReturn: 'Total Return',
    cagr: 'CAGR',
    sharpeRatio: 'Sharpe Ratio',
    sortinoRatio: 'Sortino Ratio',
    maxDrawdown: 'Max Drawdown',
    calmarRatio: 'Calmar Ratio',
    winRate: 'Win Rate',
    profitFactor: 'Profit Factor',
    totalTrades: 'Total Trades',
    valueAtRisk: 'Value at Risk',
    ulcerIndex: 'Ulcer Index',
    omegaRatio: 'Omega Ratio',
    tailRatio: 'Tail Ratio',
  }
  return names[metric] || metric
}

/**
 * Format metric value for display
 * @param {string} metric - Metric key
 * @param {number} value - Metric value
 * @returns {string} Formatted value
 */
export function formatMetricValue(metric, value) {
  if (value === null || value === undefined) return '-'

  const percentMetrics = ['totalReturn', 'cagr', 'maxDrawdown', 'winRate', 'valueAtRisk']
  const ratioMetrics = [
    'sharpeRatio',
    'sortinoRatio',
    'calmarRatio',
    'profitFactor',
    'omegaRatio',
    'tailRatio',
    'ulcerIndex',
  ]

  if (percentMetrics.includes(metric)) {
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`
  }

  if (ratioMetrics.includes(metric)) {
    return value.toFixed(2)
  }

  if (metric === 'totalTrades') {
    return value.toString()
  }

  return value.toFixed(2)
}

/**
 * Generate equity curve data for overlaid chart
 * @param {Object[]} results - Array of successful backtest results
 * @returns {Object[]} Array of data points for charting
 */
export function generateComparisonChartData(results) {
  // Find the longest equity curve
  let maxLength = 0
  for (const r of results) {
    if (r.results?.equityCurve?.length > maxLength) {
      maxLength = r.results.equityCurve.length
    }
  }

  // Normalize all equity curves to percentage returns from initial
  const chartData = []

  for (let i = 0; i < maxLength; i++) {
    const point = { index: i }

    for (const r of results) {
      const equity = r.results?.equityCurve
      if (equity && equity.length > i) {
        const initial = equity[0]
        const current = equity[i]
        point[r.strategyId] = ((current - initial) / initial) * 100
      }
    }

    chartData.push(point)
  }

  return chartData
}

// ============================================================================
// STRATEGY PORTFOLIO OPTIMIZATION
// ============================================================================

/**
 * Helper to extract equity curve from strategy result
 * Handles both nested (r.results.equityCurve) and flat (r.equityWithDates) structures
 * @param {Object} stratResult - Strategy result object
 * @returns {number[]} Equity curve values
 */
function getEquityCurve(stratResult) {
  // Try nested structure first (from runStrategyComparison)
  if (stratResult.results?.equityCurve) {
    return stratResult.results.equityCurve
  }
  // Try flat structure (from Backtest.jsx comparison results)
  if (stratResult.equityWithDates && Array.isArray(stratResult.equityWithDates)) {
    return stratResult.equityWithDates.map(e => e.equity)
  }
  return null
}

/**
 * Helper to extract equity with dates from strategy result
 * @param {Object} stratResult - Strategy result object
 * @returns {Object[]} Array of {date, equity} objects
 */
function getEquityWithDates(stratResult) {
  if (stratResult.results?.equityWithDates) {
    return stratResult.results.equityWithDates
  }
  if (stratResult.equityWithDates && Array.isArray(stratResult.equityWithDates)) {
    return stratResult.equityWithDates
  }
  return null
}

/**
 * Helper to extract metrics from strategy result
 * @param {Object} stratResult - Strategy result object
 * @returns {Object} Metrics object
 */
function getMetrics(stratResult) {
  return stratResult.results?.metrics || stratResult.metrics || {}
}

/**
 * Weight optimization methods
 */
export const OPTIMIZATION_METHODS = {
  EQUAL_WEIGHT: 'equal_weight',
  MAX_SHARPE: 'max_sharpe',
  MIN_VARIANCE: 'min_variance',
  RISK_PARITY: 'risk_parity',
  MAX_RETURN: 'max_return',
}

/**
 * Get correlation matrix for strategy returns
 * @param {Object[]} strategyResults - Array of strategy comparison results
 * @returns {Object} Correlation matrix with strategy IDs as keys
 */
export function getStrategyCorrelationMatrix(strategyResults) {
  if (!strategyResults || strategyResults.length < 2) {
    return null
  }

  const matrix = {}
  const strategies = strategyResults.filter(r => getEquityCurve(r))

  for (const strat1 of strategies) {
    matrix[strat1.strategyId] = {}
    const equity1 = getEquityCurve(strat1)
    const returns1 = calculateDailyReturns(equity1)

    for (const strat2 of strategies) {
      if (strat1.strategyId === strat2.strategyId) {
        matrix[strat1.strategyId][strat2.strategyId] = 1.0
      } else {
        const equity2 = getEquityCurve(strat2)
        const returns2 = calculateDailyReturns(equity2)
        matrix[strat1.strategyId][strat2.strategyId] = correlation(returns1, returns2)
      }
    }
  }

  return matrix
}

/**
 * Calculate strategy statistics for optimization
 * @param {Object[]} strategyResults - Array of strategy comparison results
 * @returns {Object[]} Array of strategy stats
 */
function calculateStrategyStats(strategyResults) {
  return strategyResults
    .filter(r => getEquityCurve(r))
    .map(r => {
      const equity = getEquityCurve(r)
      const returns = calculateDailyReturns(equity)
      const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length
      const variance =
        returns.reduce((sum, ret) => sum + Math.pow(ret - avgReturn, 2), 0) / returns.length
      const stdDev = Math.sqrt(variance)

      return {
        strategyId: r.strategyId,
        strategyName: r.strategyName,
        avgReturn: avgReturn * 252, // Annualized
        stdDev: stdDev * Math.sqrt(252), // Annualized
        variance: variance * 252,
        sharpe: stdDev > 0 ? (avgReturn / stdDev) * Math.sqrt(252) : 0,
        returns,
      }
    })
}

/**
 * Optimize strategy weights using specified method
 * @param {Object[]} strategyResults - Array of strategy comparison results
 * @param {Object} options - Optimization options
 * @param {string} options.method - Optimization method (from OPTIMIZATION_METHODS)
 * @param {number} options.riskFreeRate - Annual risk-free rate (default 0.04)
 * @param {Object} options.customWeights - Custom weights if method is 'custom'
 * @returns {Object} Optimization results with weights
 */
export function optimizeStrategyWeights(strategyResults, options = {}) {
  const { method = OPTIMIZATION_METHODS.EQUAL_WEIGHT, riskFreeRate = 0.04 } = options

  const strategies = strategyResults.filter(r => getEquityCurve(r))

  if (strategies.length === 0) {
    return { error: 'No valid strategies to optimize', weights: {} }
  }

  if (strategies.length === 1) {
    return {
      weights: { [strategies[0].strategyId]: 1.0 },
      method,
      expectedReturn: 0,
      expectedRisk: 0,
      expectedSharpe: 0,
    }
  }

  const stats = calculateStrategyStats(strategies)
  let weights = {}

  switch (method) {
    case OPTIMIZATION_METHODS.EQUAL_WEIGHT:
      weights = calculateEqualWeights(stats)
      break
    case OPTIMIZATION_METHODS.MAX_SHARPE:
      weights = calculateMaxSharpeWeights(stats, riskFreeRate)
      break
    case OPTIMIZATION_METHODS.MIN_VARIANCE:
      weights = calculateMinVarianceWeights(stats)
      break
    case OPTIMIZATION_METHODS.RISK_PARITY:
      weights = calculateRiskParityWeights(stats)
      break
    case OPTIMIZATION_METHODS.MAX_RETURN:
      weights = calculateMaxReturnWeights(stats)
      break
    default:
      weights = calculateEqualWeights(stats)
  }

  // Calculate portfolio metrics with these weights
  const portfolioMetrics = calculatePortfolioMetrics(stats, weights, riskFreeRate)

  return {
    weights,
    method,
    ...portfolioMetrics,
    strategies: stats.map(s => ({
      strategyId: s.strategyId,
      strategyName: s.strategyName,
      weight: weights[s.strategyId] || 0,
      expectedReturn: s.avgReturn,
      risk: s.stdDev,
      sharpe: s.sharpe,
    })),
  }
}

/**
 * Calculate equal weights
 */
function calculateEqualWeights(stats) {
  const weight = 1 / stats.length
  const weights = {}
  for (const s of stats) {
    weights[s.strategyId] = weight
  }
  return weights
}

/**
 * Calculate max Sharpe ratio weights using gradient ascent approximation
 * Note: This is a simplified approach; true optimization would use quadratic programming
 */
function calculateMaxSharpeWeights(stats, riskFreeRate) {
  // Start with equal weights
  let weights = {}
  for (const s of stats) {
    weights[s.strategyId] = 1 / stats.length
  }

  // Simple gradient ascent to maximize Sharpe
  const learningRate = 0.05
  const iterations = 100

  for (let iter = 0; iter < iterations; iter++) {
    const metrics = calculatePortfolioMetrics(stats, weights, riskFreeRate)
    const currentSharpe = metrics.expectedSharpe

    // Try adjusting each weight
    for (const s of stats) {
      const testWeights = { ...weights }
      testWeights[s.strategyId] += learningRate

      // Normalize
      const total = Object.values(testWeights).reduce((a, b) => a + b, 0)
      for (const key of Object.keys(testWeights)) {
        testWeights[key] /= total
      }

      const testMetrics = calculatePortfolioMetrics(stats, testWeights, riskFreeRate)
      if (testMetrics.expectedSharpe > currentSharpe) {
        weights = testWeights
      }
    }
  }

  // Ensure non-negative weights and normalize
  for (const key of Object.keys(weights)) {
    weights[key] = Math.max(0, weights[key])
  }
  const total = Object.values(weights).reduce((a, b) => a + b, 0)
  for (const key of Object.keys(weights)) {
    weights[key] = Number((weights[key] / total).toFixed(4))
  }

  return weights
}

/**
 * Calculate minimum variance weights
 */
function calculateMinVarianceWeights(stats) {
  // Inverse variance weighting
  const weights = {}
  let totalInverseVar = 0

  for (const s of stats) {
    const inverseVar = s.variance > 0 ? 1 / s.variance : 0
    weights[s.strategyId] = inverseVar
    totalInverseVar += inverseVar
  }

  // Normalize
  for (const key of Object.keys(weights)) {
    weights[key] =
      totalInverseVar > 0 ? Number((weights[key] / totalInverseVar).toFixed(4)) : 1 / stats.length
  }

  return weights
}

/**
 * Calculate risk parity weights (equal risk contribution)
 */
function calculateRiskParityWeights(stats) {
  // Inverse volatility weighting
  const weights = {}
  let totalInverseVol = 0

  for (const s of stats) {
    const inverseVol = s.stdDev > 0 ? 1 / s.stdDev : 0
    weights[s.strategyId] = inverseVol
    totalInverseVol += inverseVol
  }

  // Normalize
  for (const key of Object.keys(weights)) {
    weights[key] =
      totalInverseVol > 0 ? Number((weights[key] / totalInverseVol).toFixed(4)) : 1 / stats.length
  }

  return weights
}

/**
 * Calculate max return weights (concentrate in highest returning strategy)
 */
function calculateMaxReturnWeights(stats) {
  const weights = {}

  // Find the strategy with highest expected return
  let maxReturn = -Infinity
  let maxStrategy = null

  for (const s of stats) {
    weights[s.strategyId] = 0
    if (s.avgReturn > maxReturn) {
      maxReturn = s.avgReturn
      maxStrategy = s.strategyId
    }
  }

  // 100% in highest return strategy
  if (maxStrategy) {
    weights[maxStrategy] = 1.0
  } else {
    // Fallback to equal weights
    const equalWeight = 1 / stats.length
    for (const s of stats) {
      weights[s.strategyId] = equalWeight
    }
  }

  return weights
}

/**
 * Calculate portfolio metrics given weights
 */
function calculatePortfolioMetrics(stats, weights, riskFreeRate = 0.04) {
  // Portfolio expected return (weighted average)
  let expectedReturn = 0
  for (const s of stats) {
    expectedReturn += (weights[s.strategyId] || 0) * s.avgReturn
  }

  // Portfolio variance (needs covariance matrix for accuracy)
  // Simplified: sum of weighted variances (assumes zero correlation)
  let portfolioVariance = 0
  for (const s of stats) {
    const w = weights[s.strategyId] || 0
    portfolioVariance += w * w * s.variance
  }

  const expectedRisk = Math.sqrt(portfolioVariance)
  const expectedSharpe = expectedRisk > 0 ? (expectedReturn - riskFreeRate) / expectedRisk : 0

  return {
    expectedReturn: Number((expectedReturn * 100).toFixed(2)), // As percentage
    expectedRisk: Number((expectedRisk * 100).toFixed(2)), // As percentage
    expectedSharpe: Number(expectedSharpe.toFixed(2)),
  }
}

/**
 * Combine strategy equity curves with given weights
 * @param {Object[]} strategyResults - Array of strategy comparison results
 * @param {Object} weights - Weight per strategy ID (values should sum to 1)
 * @param {number} initialCapital - Starting capital (default 10000)
 * @returns {Object} Combined equity curve and metrics
 */
export function combineStrategyEquityCurves(strategyResults, weights, initialCapital = 10000) {
  const strategies = strategyResults.filter(r => getEquityCurve(r))

  if (strategies.length === 0) {
    return { error: 'No valid strategies to combine', equityCurve: [], equityWithDates: [] }
  }

  // Find the minimum length equity curve
  let minLength = Infinity
  for (const strat of strategies) {
    const equity = getEquityCurve(strat)
    if (equity.length < minLength) {
      minLength = equity.length
    }
  }

  // Combine equity curves
  const combinedEquity = []
  const combinedEquityWithDates = []

  for (let i = 0; i < minLength; i++) {
    let combinedValue = 0

    for (const strat of strategies) {
      const weight = weights[strat.strategyId] || 0
      const equityCurve = getEquityCurve(strat)
      const equity = equityCurve[i]
      const initial = equityCurve[0]

      // Calculate return at this point
      const returnPct = (equity - initial) / initial

      // Weight contribution
      combinedValue += weight * initialCapital * (1 + returnPct)
    }

    combinedEquity.push(combinedValue)

    // Get date from first strategy with equityWithDates
    let date = null
    for (const strat of strategies) {
      const equityWithDates = getEquityWithDates(strat)
      if (equityWithDates?.[i]?.date) {
        date = equityWithDates[i].date
        break
      }
    }

    combinedEquityWithDates.push({
      date,
      equity: combinedValue,
    })
  }

  // Calculate combined metrics
  const returns = calculateDailyReturns(combinedEquity)
  const avgReturn = returns.length > 0 ? returns.reduce((a, b) => a + b, 0) / returns.length : 0
  const variance =
    returns.length > 0
      ? returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length
      : 0
  const stdDev = Math.sqrt(variance)

  const totalReturn =
    combinedEquity.length > 0
      ? ((combinedEquity[combinedEquity.length - 1] - combinedEquity[0]) / combinedEquity[0]) * 100
      : 0

  // Max drawdown
  let maxPeak = combinedEquity[0]
  let maxDD = 0
  for (const equity of combinedEquity) {
    if (equity > maxPeak) maxPeak = equity
    const dd = ((maxPeak - equity) / maxPeak) * 100
    if (dd > maxDD) maxDD = dd
  }

  return {
    equityCurve: combinedEquity,
    equityWithDates: combinedEquityWithDates,
    metrics: {
      totalReturn: Number(totalReturn.toFixed(2)),
      maxDrawdown: Number(-maxDD.toFixed(2)),
      sharpeRatio: stdDev > 0 ? Number(((avgReturn / stdDev) * Math.sqrt(252)).toFixed(2)) : 0,
      volatility: Number((stdDev * Math.sqrt(252) * 100).toFixed(2)),
      finalValue: combinedEquity[combinedEquity.length - 1] || initialCapital,
    },
    weights,
  }
}

/**
 * Calculate diversification benefit from combining strategies
 * @param {Object[]} strategyResults - Individual strategy results
 * @param {Object} combinedResult - Result from combineStrategyEquityCurves
 * @returns {Object} Diversification metrics
 */
export function calculateDiversificationBenefit(strategyResults, combinedResult) {
  if (!combinedResult || !combinedResult.metrics) {
    return { diversificationBenefit: 0, message: 'No combined result' }
  }

  const strategies = strategyResults.filter(r => getEquityCurve(r))

  if (strategies.length < 2) {
    return { diversificationBenefit: 0, message: 'Need at least 2 strategies' }
  }

  // Calculate weighted average of individual drawdowns
  let weightedDD = 0
  let weightedVol = 0

  for (const strat of strategies) {
    const weight = combinedResult.weights[strat.strategyId] || 0
    const metrics = getMetrics(strat)

    weightedDD += weight * Math.abs(metrics.maxDrawdown || 0)

    // Calculate volatility for each strategy
    const equity = getEquityCurve(strat)
    const returns = calculateDailyReturns(equity)
    const avgRet = returns.reduce((a, b) => a + b, 0) / returns.length
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - avgRet, 2), 0) / returns.length
    const vol = Math.sqrt(variance) * Math.sqrt(252) * 100
    weightedVol += weight * vol
  }

  // Compare combined metrics to weighted average
  const combinedDD = Math.abs(combinedResult.metrics.maxDrawdown)
  const combinedVol = combinedResult.metrics.volatility

  const ddBenefit = weightedDD > 0 ? ((weightedDD - combinedDD) / weightedDD) * 100 : 0
  const volBenefit = weightedVol > 0 ? ((weightedVol - combinedVol) / weightedVol) * 100 : 0

  return {
    expectedDrawdown: Number(weightedDD.toFixed(2)),
    actualDrawdown: Number(combinedDD.toFixed(2)),
    drawdownReduction: Number(ddBenefit.toFixed(1)),
    expectedVolatility: Number(weightedVol.toFixed(2)),
    actualVolatility: Number(combinedVol.toFixed(2)),
    volatilityReduction: Number(volBenefit.toFixed(1)),
    diversificationBenefit: Number(((ddBenefit + volBenefit) / 2).toFixed(1)),
    message:
      ddBenefit > 0 || volBenefit > 0
        ? `Combining strategies reduced risk by ${((ddBenefit + volBenefit) / 2).toFixed(1)}%`
        : 'No diversification benefit detected',
  }
}
