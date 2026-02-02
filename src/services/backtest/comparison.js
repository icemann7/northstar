/**
 * Strategy Comparison Module
 * Compare multiple strategies side-by-side
 */

import { runBacktest } from './engine'
// pearsonCorrelation import removed - using local correlation function instead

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
 * Calculate Pearson correlation coefficient
 * @param {number[]} x - First array
 * @param {number[]} y - Second array
 * @returns {number} Correlation (-1 to 1)
 */
function correlation(x, y) {
  if (!x || !y || x.length < 2 || y.length < 2) return 0

  const n = Math.min(x.length, y.length)
  const xSlice = x.slice(0, n)
  const ySlice = y.slice(0, n)

  const xMean = xSlice.reduce((a, b) => a + b, 0) / n
  const yMean = ySlice.reduce((a, b) => a + b, 0) / n

  let numerator = 0
  let xDenom = 0
  let yDenom = 0

  for (let i = 0; i < n; i++) {
    const xDiff = xSlice[i] - xMean
    const yDiff = ySlice[i] - yMean
    numerator += xDiff * yDiff
    xDenom += xDiff * xDiff
    yDenom += yDiff * yDiff
  }

  const denom = Math.sqrt(xDenom * yDenom)
  if (denom === 0) return 0

  return Number((numerator / denom).toFixed(2))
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
