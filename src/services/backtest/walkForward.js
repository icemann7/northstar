/**
 * Walk-Forward Validation Module
 *
 * Implements walk-forward analysis for strategy validation.
 * Walk-forward testing divides data into in-sample (IS) and out-of-sample (OOS) periods,
 * optimizes parameters on IS data, and validates on OOS data.
 *
 * Features:
 * - Rolling vs anchored window modes
 * - Per-window parameter optimization tracking
 * - Degradation factor calculation (OOS/IS performance)
 * - Parameter stability analysis
 * - Robustness score (0-100)
 */

import { sharpeRatio, maxDrawdown, totalReturn, cagr } from './metrics'

// Default trading days per year
const TRADING_DAYS_PER_YEAR = 252

/**
 * Walk-forward window configuration
 * @typedef {Object} WalkForwardConfig
 * @property {number} inSampleDays - Number of days for in-sample period
 * @property {number} outOfSampleDays - Number of days for out-of-sample period
 * @property {string} mode - 'rolling' or 'anchored'
 * @property {number} minWindows - Minimum number of windows required
 */

/**
 * Walk-forward window result
 * @typedef {Object} WindowResult
 * @property {number} windowIndex - Window number (0-based)
 * @property {Object} inSamplePeriod - { startDate, endDate, startIndex, endIndex }
 * @property {Object} outOfSamplePeriod - { startDate, endDate, startIndex, endIndex }
 * @property {Object} inSampleMetrics - Performance metrics from IS period
 * @property {Object} outOfSampleMetrics - Performance metrics from OOS period
 * @property {number} degradationFactor - OOS Sharpe / IS Sharpe
 * @property {Object} optimizedParams - Parameters selected/optimized for this window
 */

/**
 * Create walk-forward windows from equity data
 *
 * @param {Object[]} equityWithDates - Array of { date, value }
 * @param {WalkForwardConfig} config - Walk-forward configuration
 * @returns {Object[]} Array of window definitions
 */
export function createWalkForwardWindows(equityWithDates, config) {
  const {
    inSampleDays = 252,
    outOfSampleDays = 63,
    mode = 'rolling',
    minWindows = 3
  } = config

  if (!equityWithDates || equityWithDates.length === 0) {
    return []
  }

  const totalDays = equityWithDates.length
  const windowSize = inSampleDays + outOfSampleDays
  const windows = []

  if (mode === 'rolling') {
    // Rolling window: IS window slides forward
    let startIndex = 0
    while (startIndex + windowSize <= totalDays) {
      windows.push({
        windowIndex: windows.length,
        inSamplePeriod: {
          startIndex,
          endIndex: startIndex + inSampleDays - 1,
          startDate: equityWithDates[startIndex].date,
          endDate: equityWithDates[startIndex + inSampleDays - 1].date
        },
        outOfSamplePeriod: {
          startIndex: startIndex + inSampleDays,
          endIndex: startIndex + windowSize - 1,
          startDate: equityWithDates[startIndex + inSampleDays].date,
          endDate: equityWithDates[startIndex + windowSize - 1].date
        }
      })
      startIndex += outOfSampleDays // Slide by OOS period size
    }
  } else {
    // Anchored window: IS always starts from beginning
    let oosStart = inSampleDays
    while (oosStart + outOfSampleDays <= totalDays) {
      windows.push({
        windowIndex: windows.length,
        inSamplePeriod: {
          startIndex: 0,
          endIndex: oosStart - 1,
          startDate: equityWithDates[0].date,
          endDate: equityWithDates[oosStart - 1].date
        },
        outOfSamplePeriod: {
          startIndex: oosStart,
          endIndex: oosStart + outOfSampleDays - 1,
          startDate: equityWithDates[oosStart].date,
          endDate: equityWithDates[oosStart + outOfSampleDays - 1].date
        }
      })
      oosStart += outOfSampleDays
    }
  }

  // Check minimum windows requirement
  if (windows.length < minWindows) {
    console.warn(
      `Walk-forward: Only ${windows.length} windows created, minimum ${minWindows} required. ` +
      `Consider reducing window sizes or using more data.`
    )
  }

  return windows
}

/**
 * Calculate metrics for a window period
 *
 * @param {Object[]} equityWithDates - Full equity data
 * @param {Object} period - Period definition { startIndex, endIndex }
 * @returns {Object} Performance metrics for the period
 */
export function calculateWindowMetrics(equityWithDates, period) {
  const { startIndex, endIndex } = period

  if (startIndex > endIndex || endIndex >= equityWithDates.length) {
    return null
  }

  // Extract equity values for the period
  const periodData = equityWithDates.slice(startIndex, endIndex + 1)
  const equityCurve = periodData.map(d => d.value)

  if (equityCurve.length < 2) {
    return null
  }

  const initialValue = equityCurve[0]
  const finalValue = equityCurve[equityCurve.length - 1]
  const tradingDays = equityCurve.length

  return {
    totalReturn: totalReturn(initialValue, finalValue),
    cagr: cagr(initialValue, finalValue, tradingDays),
    sharpeRatio: sharpeRatio(equityCurve),
    maxDrawdown: maxDrawdown(equityCurve).maxDrawdown,
    tradingDays,
    startValue: initialValue,
    endValue: finalValue
  }
}

/**
 * Calculate degradation factor between IS and OOS performance
 * Degradation > 1 means OOS outperformed IS (rare but possible)
 * Degradation < 1 means OOS underperformed IS (expected)
 * Lower degradation suggests overfitting
 *
 * @param {Object} isMetrics - In-sample metrics
 * @param {Object} oosMetrics - Out-of-sample metrics
 * @returns {number} Degradation factor
 */
export function calculateDegradationFactor(isMetrics, oosMetrics) {
  if (!isMetrics || !oosMetrics) return 0

  // Use Sharpe ratio for degradation calculation
  const isSharpe = isMetrics.sharpeRatio || 0
  const oosSharpe = oosMetrics.sharpeRatio || 0

  // Handle edge cases
  if (isSharpe === 0) {
    return oosSharpe >= 0 ? 1 : 0
  }

  // If IS Sharpe is negative, positive OOS Sharpe is good
  if (isSharpe < 0 && oosSharpe > 0) {
    return 1.5 // Better than expected
  }

  // Standard degradation: OOS / IS
  return oosSharpe / isSharpe
}

/**
 * Run walk-forward analysis on equity data
 *
 * @param {Object[]} equityWithDates - Array of { date, value }
 * @param {WalkForwardConfig} config - Walk-forward configuration
 * @param {Object} options - Additional options
 * @returns {Object} Walk-forward analysis results
 */
export function runWalkForwardAnalysis(equityWithDates, config, options = {}) {
  if (!equityWithDates || equityWithDates.length === 0) {
    return {
      windows: [],
      summary: null,
      robustnessScore: 0,
      isValid: false,
      error: 'No equity data provided'
    }
  }

  // Create windows
  const windows = createWalkForwardWindows(equityWithDates, config)

  if (windows.length === 0) {
    return {
      windows: [],
      summary: null,
      robustnessScore: 0,
      isValid: false,
      error: 'Insufficient data for walk-forward analysis'
    }
  }

  // Calculate metrics for each window
  const windowResults = windows.map(window => {
    const isMetrics = calculateWindowMetrics(equityWithDates, window.inSamplePeriod)
    const oosMetrics = calculateWindowMetrics(equityWithDates, window.outOfSamplePeriod)
    const degradationFactor = calculateDegradationFactor(isMetrics, oosMetrics)

    return {
      ...window,
      inSampleMetrics: isMetrics,
      outOfSampleMetrics: oosMetrics,
      degradationFactor: Number(degradationFactor.toFixed(3)),
      optimizedParams: options.params || null
    }
  })

  // Calculate summary statistics
  const summary = calculateWalkForwardSummary(windowResults)

  // Calculate robustness score
  const robustnessScore = calculateRobustnessScore(windowResults, summary)

  return {
    windows: windowResults,
    summary,
    robustnessScore,
    isValid: windowResults.length >= (config.minWindows || 3),
    config
  }
}

/**
 * Calculate summary statistics from walk-forward windows
 *
 * @param {Object[]} windowResults - Array of window results
 * @returns {Object} Summary statistics
 */
export function calculateWalkForwardSummary(windowResults) {
  if (!windowResults || windowResults.length === 0) {
    return null
  }

  const validWindows = windowResults.filter(
    w => w.inSampleMetrics && w.outOfSampleMetrics
  )

  if (validWindows.length === 0) {
    return null
  }

  // Collect metrics
  const isSharpes = validWindows.map(w => w.inSampleMetrics.sharpeRatio)
  const oosSharpes = validWindows.map(w => w.outOfSampleMetrics.sharpeRatio)
  const isReturns = validWindows.map(w => w.inSampleMetrics.totalReturn)
  const oosReturns = validWindows.map(w => w.outOfSampleMetrics.totalReturn)
  const degradationFactors = validWindows.map(w => w.degradationFactor)
  const oosMaxDDs = validWindows.map(w => w.outOfSampleMetrics.maxDrawdown)

  // Calculate statistics
  const avgIsSharpe = mean(isSharpes)
  const avgOosSharpe = mean(oosSharpes)
  const avgIsReturn = mean(isReturns)
  const avgOosReturn = mean(oosReturns)
  const avgDegradation = mean(degradationFactors)
  const avgOosMaxDD = mean(oosMaxDDs)

  // Calculate consistency metrics
  const oosWinRate = (oosSharpes.filter(s => s > 0).length / oosSharpes.length) * 100
  const oosPositiveReturnRate = (oosReturns.filter(r => r > 0).length / oosReturns.length) * 100

  // Sharpe stability (lower std dev = more stable)
  const oosSharpeStdDev = standardDeviation(oosSharpes)
  const sharpeStability = avgOosSharpe !== 0
    ? 1 - Math.min(Math.abs(oosSharpeStdDev / avgOosSharpe), 1)
    : 0

  return {
    totalWindows: validWindows.length,

    // In-Sample Summary
    avgInSampleSharpe: Number(avgIsSharpe.toFixed(2)),
    avgInSampleReturn: Number(avgIsReturn.toFixed(2)),

    // Out-of-Sample Summary
    avgOutOfSampleSharpe: Number(avgOosSharpe.toFixed(2)),
    avgOutOfSampleReturn: Number(avgOosReturn.toFixed(2)),
    avgOutOfSampleMaxDrawdown: Number(avgOosMaxDD.toFixed(2)),

    // Degradation Analysis
    avgDegradationFactor: Number(avgDegradation.toFixed(3)),
    minDegradationFactor: Number(Math.min(...degradationFactors).toFixed(3)),
    maxDegradationFactor: Number(Math.max(...degradationFactors).toFixed(3)),

    // Consistency Metrics
    oosWinRate: Number(oosWinRate.toFixed(1)),
    oosPositiveReturnRate: Number(oosPositiveReturnRate.toFixed(1)),
    sharpeStability: Number((sharpeStability * 100).toFixed(1)),

    // Raw data for further analysis
    degradationFactors,
    oosSharpes,
    oosReturns
  }
}

/**
 * Calculate robustness score (0-100)
 * Higher score indicates more robust strategy
 *
 * Components:
 * - OOS win rate (25%)
 * - Average degradation factor (25%)
 * - Sharpe stability (25%)
 * - OOS positive return rate (25%)
 *
 * @param {Object[]} windowResults - Window results
 * @param {Object} summary - Walk-forward summary
 * @returns {number} Robustness score 0-100
 */
export function calculateRobustnessScore(windowResults, summary) {
  if (!summary || !windowResults || windowResults.length === 0) {
    return 0
  }

  let score = 0

  // Component 1: OOS Win Rate (0-25 points)
  // 100% win rate = 25 points
  score += (summary.oosWinRate / 100) * 25

  // Component 2: Degradation Factor (0-25 points)
  // Degradation >= 0.8 = 25 points, scales down to 0
  const degradationScore = Math.min(summary.avgDegradationFactor / 0.8, 1) * 25
  score += Math.max(degradationScore, 0)

  // Component 3: Sharpe Stability (0-25 points)
  // Higher stability = higher score
  score += (summary.sharpeStability / 100) * 25

  // Component 4: OOS Positive Return Rate (0-25 points)
  score += (summary.oosPositiveReturnRate / 100) * 25

  // Penalty for insufficient windows
  if (windowResults.length < 5) {
    score *= 0.8 // 20% penalty
  } else if (windowResults.length < 3) {
    score *= 0.5 // 50% penalty
  }

  return Math.round(Math.max(0, Math.min(100, score)))
}

/**
 * Analyze parameter stability across walk-forward windows
 *
 * @param {Object[]} windowResults - Window results with optimizedParams
 * @returns {Object} Parameter stability analysis
 */
export function analyzeParameterStability(windowResults) {
  if (!windowResults || windowResults.length === 0) {
    return null
  }

  const windowsWithParams = windowResults.filter(w => w.optimizedParams)

  if (windowsWithParams.length === 0) {
    return null
  }

  // Get all parameter names from first window
  const paramNames = Object.keys(windowsWithParams[0].optimizedParams)

  // Calculate stability for each parameter
  const parameterStability = {}

  for (const paramName of paramNames) {
    const values = windowsWithParams.map(w => w.optimizedParams[paramName])
    const numericValues = values.filter(v => typeof v === 'number')

    if (numericValues.length >= 2) {
      const avg = mean(numericValues)
      const stdDev = standardDeviation(numericValues)
      const coefficientOfVariation = avg !== 0 ? (stdDev / Math.abs(avg)) * 100 : 0

      parameterStability[paramName] = {
        mean: Number(avg.toFixed(4)),
        stdDev: Number(stdDev.toFixed(4)),
        min: Math.min(...numericValues),
        max: Math.max(...numericValues),
        coefficientOfVariation: Number(coefficientOfVariation.toFixed(2)),
        // Lower CV = more stable
        stability: Number(Math.max(0, 100 - coefficientOfVariation).toFixed(1))
      }
    } else {
      // Non-numeric or single value
      const uniqueValues = [...new Set(values)]
      parameterStability[paramName] = {
        values: uniqueValues,
        stability: uniqueValues.length === 1 ? 100 : 50
      }
    }
  }

  // Overall stability score
  const stabilities = Object.values(parameterStability).map(p => p.stability)
  const overallStability = mean(stabilities)

  return {
    parameters: parameterStability,
    overallStability: Number(overallStability.toFixed(1)),
    totalWindows: windowsWithParams.length
  }
}

/**
 * Generate walk-forward report
 *
 * @param {Object} results - Walk-forward analysis results
 * @returns {Object} Formatted report
 */
export function generateWalkForwardReport(results) {
  if (!results || !results.isValid) {
    return {
      status: 'invalid',
      message: results?.error || 'Walk-forward analysis failed',
      recommendations: ['Ensure sufficient historical data is available']
    }
  }

  const { summary, robustnessScore, windows } = results
  const recommendations = []

  // Generate status
  let status
  if (robustnessScore >= 70) {
    status = 'robust'
  } else if (robustnessScore >= 50) {
    status = 'moderate'
  } else if (robustnessScore >= 30) {
    status = 'weak'
  } else {
    status = 'poor'
  }

  // Generate recommendations
  if (summary.avgDegradationFactor < 0.5) {
    recommendations.push(
      'High degradation detected. Strategy may be overfit to historical data. ' +
      'Consider simplifying the strategy or using more robust parameters.'
    )
  }

  if (summary.oosWinRate < 50) {
    recommendations.push(
      'Out-of-sample win rate is below 50%. Strategy consistency is questionable.'
    )
  }

  if (summary.sharpeStability < 50) {
    recommendations.push(
      'Sharpe ratio shows high variability across windows. ' +
      'Strategy performance is inconsistent.'
    )
  }

  if (windows.length < 5) {
    recommendations.push(
      'Limited number of walk-forward windows. Consider using more historical data ' +
      'or smaller window sizes for more reliable analysis.'
    )
  }

  if (summary.avgOutOfSampleMaxDrawdown > 20) {
    recommendations.push(
      'Average out-of-sample max drawdown exceeds 20%. Consider adding risk management rules.'
    )
  }

  // Success indicators
  if (summary.avgDegradationFactor >= 0.8 && summary.oosWinRate >= 60) {
    recommendations.push(
      'Strategy shows good out-of-sample consistency. Consider forward testing with live data.'
    )
  }

  return {
    status,
    robustnessScore,
    summary: {
      totalWindows: summary.totalWindows,
      avgDegradationFactor: summary.avgDegradationFactor,
      oosWinRate: summary.oosWinRate,
      avgOutOfSampleSharpe: summary.avgOutOfSampleSharpe,
      avgOutOfSampleReturn: summary.avgOutOfSampleReturn
    },
    interpretation: getScoreInterpretation(robustnessScore),
    recommendations
  }
}

/**
 * Get human-readable interpretation of robustness score
 *
 * @param {number} score - Robustness score 0-100
 * @returns {string} Interpretation
 */
function getScoreInterpretation(score) {
  if (score >= 80) {
    return 'Excellent: Strategy shows strong out-of-sample performance with minimal degradation. Suitable for live trading with appropriate risk management.'
  } else if (score >= 70) {
    return 'Good: Strategy demonstrates consistent performance across most periods. Minor optimization may improve results.'
  } else if (score >= 50) {
    return 'Moderate: Strategy shows promise but has inconsistent performance. Further analysis and optimization recommended.'
  } else if (score >= 30) {
    return 'Weak: Significant degradation between in-sample and out-of-sample periods suggests overfitting. Consider simplifying the strategy.'
  } else {
    return 'Poor: Strategy fails to maintain performance out-of-sample. Fundamental redesign may be necessary.'
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Calculate mean of an array
 * @param {number[]} arr - Array of numbers
 * @returns {number} Mean value
 */
function mean(arr) {
  if (!arr || arr.length === 0) return 0
  return arr.reduce((a, b) => a + b, 0) / arr.length
}

/**
 * Calculate standard deviation
 * @param {number[]} arr - Array of numbers
 * @returns {number} Standard deviation
 */
function standardDeviation(arr) {
  if (!arr || arr.length < 2) return 0
  const avg = mean(arr)
  const squaredDiffs = arr.map(x => Math.pow(x - avg, 2))
  return Math.sqrt(squaredDiffs.reduce((a, b) => a + b, 0) / arr.length)
}
