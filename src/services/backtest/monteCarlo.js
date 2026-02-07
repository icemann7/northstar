/**
 * Monte Carlo Simulation Module
 * Statistical analysis of strategy robustness through trade sequence randomization
 */

import { maxDrawdown } from './metrics'
import { standardDeviation as calculateStdDev } from './mathUtils'

/**
 * Shuffle array using Fisher-Yates algorithm
 *
 * @param {Array} array - Array to shuffle
 * @returns {Array} Shuffled copy of array
 */
function shuffleArray(array) {
  const shuffled = [...array]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

/**
 * Simulate equity curve from trade sequence
 *
 * @param {Object[]} trades - Array of trade objects (SELL trades only with P&L)
 * @param {number} initialCapital - Starting capital
 * @returns {number[]} Simulated equity curve
 */
function simulateEquityCurve(trades, initialCapital) {
  const curve = [initialCapital]
  let equity = initialCapital

  for (const trade of trades) {
    // Apply P&L to equity
    equity += trade.pnl || 0
    curve.push(equity)
  }

  return curve
}

/**
 * Run Monte Carlo simulation
 *
 * @param {Object} backtestResults - Original backtest results
 * @param {Object} options - Simulation options
 * @param {number} options.simulations - Number of simulations (default 1000)
 * @param {number} options.ruinThreshold - Ruin threshold as fraction of initial (default 0.5)
 * @param {Function} options.onProgress - Progress callback
 * @returns {Object} Monte Carlo simulation results
 */
export async function runMonteCarloSimulation(backtestResults, options = {}) {
  const { simulations = 1000, ruinThreshold = 0.5, onProgress } = options

  const initialCapital =
    backtestResults.metrics?.initialCapital || backtestResults.initialCapital || 10000

  // Extract completed trades (SELL trades with P&L) — prefer full trade list
  const allTrades = backtestResults.allTrades || backtestResults.trades || []
  const completedTrades = allTrades.filter(t => t.type === 'SELL' && t.pnl !== undefined)

  if (completedTrades.length < 2) {
    return {
      error: 'Insufficient trades for Monte Carlo simulation (minimum 2 required)',
      simulations: [],
      statistics: null,
      confidenceIntervals: null,
      riskOfRuin: 0,
    }
  }

  const results = []
  const startTime = Date.now()

  for (let i = 0; i < simulations; i++) {
    // Report progress every 100 simulations
    if (i % 100 === 0) {
      onProgress?.({
        current: i,
        total: simulations,
        progress: (i / simulations) * 100,
        elapsedMs: Date.now() - startTime,
      })
    }

    // Bootstrap resample (with replacement) to produce varied outcomes.
    // Pure permutation preserves the sum so every simulation ends identically.
    const resampledTrades = []
    for (let j = 0; j < completedTrades.length; j++) {
      resampledTrades.push(completedTrades[Math.floor(Math.random() * completedTrades.length)])
    }

    // Simulate equity curve
    const equityCurve = simulateEquityCurve(resampledTrades, initialCapital)

    // Calculate metrics
    const finalValue = equityCurve[equityCurve.length - 1]
    const { maxDrawdown: maxDD } = maxDrawdown(equityCurve)

    // Check for ruin (equity drops below threshold)
    const ruinLevel = initialCapital * ruinThreshold
    const hitRuin = equityCurve.some(v => v <= ruinLevel)

    results.push({
      finalValue,
      totalReturn: ((finalValue - initialCapital) / initialCapital) * 100,
      maxDrawdown: maxDD,
      hitRuin,
      // Store downsampled equity curve for visualization (max 50 points)
      equityCurve: downsampleCurve(equityCurve, 50),
    })
  }

  // Report completion
  onProgress?.({
    current: simulations,
    total: simulations,
    progress: 100,
    elapsedMs: Date.now() - startTime,
  })

  // Calculate statistics
  const statistics = calculateDistributionStats(results, initialCapital)
  const confidenceIntervals = calculateConfidenceIntervals(results, initialCapital)
  const riskOfRuin = calculateRiskOfRuin(results)

  // Sort a copy of results for percentile calculations
  const sortedByFinal = [...results].sort((a, b) => a.finalValue - b.finalValue)

  return {
    simulations: results,
    statistics,
    confidenceIntervals,
    riskOfRuin,
    originalResult: {
      finalValue: backtestResults.metrics?.finalValue,
      totalReturn: backtestResults.metrics?.totalReturn,
      maxDrawdown: backtestResults.metrics?.maxDrawdown,
    },
    percentileOfOriginal: calculatePercentile(
      sortedByFinal.map(r => r.finalValue),
      backtestResults.metrics?.finalValue || initialCapital
    ),
    elapsedMs: Date.now() - startTime,
  }
}

/**
 * Calculate distribution statistics from simulation results
 *
 * @param {Object[]} results - Simulation results
 * @param {number} initialCapital - Initial capital
 * @returns {Object} Distribution statistics
 */
function calculateDistributionStats(results, _initialCapital) {
  const finalValues = results.map(r => r.finalValue).sort((a, b) => a - b)
  const returns = results.map(r => r.totalReturn).sort((a, b) => a - b)
  const drawdowns = results.map(r => r.maxDrawdown).sort((a, b) => a - b)

  const n = finalValues.length

  return {
    finalValue: {
      min: finalValues[0],
      max: finalValues[n - 1],
      mean: finalValues.reduce((a, b) => a + b, 0) / n,
      median: finalValues[Math.floor(n / 2)],
      std: calculateStdDev(finalValues),
      percentile5: finalValues[Math.floor(n * 0.05)],
      percentile25: finalValues[Math.floor(n * 0.25)],
      percentile75: finalValues[Math.floor(n * 0.75)],
      percentile95: finalValues[Math.floor(n * 0.95)],
    },
    totalReturn: {
      min: returns[0],
      max: returns[n - 1],
      mean: returns.reduce((a, b) => a + b, 0) / n,
      median: returns[Math.floor(n / 2)],
      std: calculateStdDev(returns),
      percentile5: returns[Math.floor(n * 0.05)],
      percentile95: returns[Math.floor(n * 0.95)],
    },
    maxDrawdown: {
      min: drawdowns[0],
      max: drawdowns[n - 1],
      mean: drawdowns.reduce((a, b) => a + b, 0) / n,
      median: drawdowns[Math.floor(n / 2)],
      percentile5: drawdowns[Math.floor(n * 0.05)],
      percentile95: drawdowns[Math.floor(n * 0.95)],
    },
  }
}

/**
 * Calculate confidence intervals
 *
 * @param {Object[]} results - Simulation results
 * @param {number} initialCapital - Initial capital
 * @returns {Object} Confidence intervals
 */
function calculateConfidenceIntervals(results, _initialCapital) {
  const finalValues = results.map(r => r.finalValue).sort((a, b) => a - b)
  const n = finalValues.length

  return {
    90: {
      lower: finalValues[Math.floor(n * 0.05)],
      upper: finalValues[Math.floor(n * 0.95)],
      description: '90% of outcomes fall within this range',
    },
    95: {
      lower: finalValues[Math.floor(n * 0.025)],
      upper: finalValues[Math.floor(n * 0.975)],
      description: '95% of outcomes fall within this range',
    },
    99: {
      lower: finalValues[Math.floor(n * 0.005)],
      upper: finalValues[Math.floor(n * 0.995)],
      description: '99% of outcomes fall within this range',
    },
  }
}

/**
 * Calculate risk of ruin
 *
 * @param {Object[]} results - Simulation results
 * @returns {number} Risk of ruin as percentage
 */
function calculateRiskOfRuin(results) {
  const ruinCount = results.filter(r => r.hitRuin).length
  return (ruinCount / results.length) * 100
}

// calculateStdDev is now imported from ./mathUtils (aliased from standardDeviation)

/**
 * Calculate percentile of a value in a sorted array
 *
 * @param {number[]} sortedValues - Sorted array of values
 * @param {number} value - Value to find percentile for
 * @returns {number} Percentile (0-100)
 */
function calculatePercentile(sortedValues, value) {
  let count = 0
  for (const v of sortedValues) {
    if (v <= value) count++
    else break
  }
  return (count / sortedValues.length) * 100
}

/**
 * Downsample curve for visualization
 *
 * @param {number[]} curve - Original curve
 * @param {number} maxPoints - Maximum points to keep
 * @returns {number[]} Downsampled curve
 */
function downsampleCurve(curve, maxPoints) {
  if (curve.length <= maxPoints) return curve

  const result = []
  const step = curve.length / maxPoints

  for (let i = 0; i < maxPoints; i++) {
    const index = Math.min(Math.floor(i * step), curve.length - 1)
    result.push(curve[index])
  }

  // Always include the last point
  result[result.length - 1] = curve[curve.length - 1]

  return result
}

/**
 * Generate histogram data for visualization
 *
 * @param {number[]} values - Array of values
 * @param {number} bins - Number of bins (default 20)
 * @returns {Object[]} Histogram data { binStart, binEnd, count, percentage }
 */
export function generateHistogram(values, bins = 20) {
  if (!values || values.length === 0) return []

  const sortedValues = [...values].sort((a, b) => a - b)
  const min = sortedValues[0]
  const max = sortedValues[sortedValues.length - 1]

  // Guard against division by zero when all values are identical
  if (max === min) {
    return [
      {
        binStart: min,
        binEnd: min,
        binMid: min,
        count: values.length,
        percentage: 100,
      },
    ]
  }

  const binWidth = (max - min) / bins

  const histogram = []
  for (let i = 0; i < bins; i++) {
    const binStart = min + i * binWidth
    const binEnd = binStart + binWidth
    histogram.push({
      binStart,
      binEnd,
      binMid: (binStart + binEnd) / 2,
      count: 0,
      percentage: 0,
    })
  }

  // Count values in each bin
  for (const value of values) {
    const binIndex = Math.min(Math.floor((value - min) / binWidth), bins - 1)
    histogram[binIndex].count++
  }

  // Calculate percentages
  const total = values.length
  for (const bin of histogram) {
    bin.percentage = (bin.count / total) * 100
  }

  return histogram
}

/**
 * Run Monte Carlo with bootstrap resampling
 * Alternative method that samples with replacement
 *
 * @param {Object} backtestResults - Original backtest results
 * @param {Object} options - Simulation options
 * @returns {Object} Bootstrap simulation results
 */
export async function runBootstrapSimulation(backtestResults, options = {}) {
  const {
    simulations = 1000,
    sampleSize = null, // If null, use original trade count
    onProgress,
  } = options

  const initialCapital =
    backtestResults.metrics?.initialCapital || backtestResults.initialCapital || 10000

  const allTrades = backtestResults.allTrades || backtestResults.trades || []
  const completedTrades = allTrades.filter(t => t.type === 'SELL' && t.pnl !== undefined)

  if (completedTrades.length < 2) {
    return {
      error: 'Insufficient trades for bootstrap simulation',
      simulations: [],
      statistics: null,
    }
  }

  const tradeSampleSize = sampleSize || completedTrades.length
  const results = []

  for (let i = 0; i < simulations; i++) {
    if (i % 100 === 0) {
      onProgress?.({
        current: i,
        total: simulations,
        progress: (i / simulations) * 100,
      })
    }

    // Bootstrap sample (with replacement)
    const sampledTrades = []
    for (let j = 0; j < tradeSampleSize; j++) {
      const randomIndex = Math.floor(Math.random() * completedTrades.length)
      sampledTrades.push(completedTrades[randomIndex])
    }

    // Simulate equity curve
    const equityCurve = simulateEquityCurve(sampledTrades, initialCapital)
    const finalValue = equityCurve[equityCurve.length - 1]
    const { maxDrawdown: maxDD } = maxDrawdown(equityCurve)

    results.push({
      finalValue,
      totalReturn: ((finalValue - initialCapital) / initialCapital) * 100,
      maxDrawdown: maxDD,
    })
  }

  const statistics = calculateDistributionStats(results, initialCapital)
  const confidenceIntervals = calculateConfidenceIntervals(results, initialCapital)

  return {
    simulations: results,
    statistics,
    confidenceIntervals,
    sampleSize: tradeSampleSize,
    originalTradeCount: completedTrades.length,
  }
}

/**
 * Run Monte Carlo to estimate optimal position sizing
 *
 * @param {Object} backtestResults - Original backtest results
 * @param {Object} options - Options
 * @returns {Object} Position sizing analysis
 */
export async function analyzePositionSizing(backtestResults, options = {}) {
  const {
    positionSizes = [0.5, 0.75, 1, 1.25, 1.5, 2], // Multipliers of original
    simulations = 500,
    onProgress,
  } = options

  const results = []

  for (let i = 0; i < positionSizes.length; i++) {
    const multiplier = positionSizes[i]

    onProgress?.({
      current: i + 1,
      total: positionSizes.length,
      currentMultiplier: multiplier,
    })

    // Scale trade P&Ls by multiplier
    const scaledResults = {
      ...backtestResults,
      trades: backtestResults.trades.map(t => ({
        ...t,
        pnl: t.pnl !== undefined ? t.pnl * multiplier : undefined,
      })),
    }

    const mcResults = await runMonteCarloSimulation(scaledResults, {
      simulations,
      onProgress: null, // Suppress inner progress
    })

    results.push({
      multiplier,
      statistics: mcResults.statistics,
      riskOfRuin: mcResults.riskOfRuin,
      medianReturn: mcResults.statistics?.totalReturn?.median || 0,
      worstCase: mcResults.statistics?.totalReturn?.percentile5 || 0,
    })
  }

  // Find optimal multiplier (highest median return with acceptable risk)
  const optimal = results.reduce((best, current) => {
    if (current.riskOfRuin > 10) return best // Skip if risk of ruin > 10%
    if (current.medianReturn > (best?.medianReturn || -Infinity)) {
      return current
    }
    return best
  }, null)

  return {
    results,
    optimal,
    recommendation: optimal
      ? `Consider ${optimal.multiplier}x position sizing for optimal risk-adjusted returns`
      : 'Current position sizing appears appropriate',
  }
}
